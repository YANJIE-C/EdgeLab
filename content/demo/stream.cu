// Educational CUDA sample. Only one record is active in a stream.
// Input storage is [sensors, 5, 14]. All offsets count floats.
// Mode and arrival flags have one byte per sensor.
// The purpose is to trace ownership, masking and reuse on paper.
constexpr int frames = 5, channels = 14, features = 16;
constexpr int span = features + 2;
constexpr int history = 6, width = 48;
__device__ float clip(float value) {
    return fminf(1.0f, fmaxf(-1.0f, value));
}
extern "C" __global__ void routes(const float* samples, const unsigned char* present, const unsigned char* arrived, float* slot) {
    const int s = blockIdx.x, lane = threadIdx.x;
    float* row = slot + s * 18;
    const bool visible = present[s] && arrived[s];
    if (lane == 0) { row[16] = present[s] != 0; row[17] = visible; }
    if (!visible) { if (lane < 16) row[lane] = 0.0f; return; }
    // Each block has exactly 32 threads. Every thread in this
    // block takes the same visibility branch before the barrier.
    __shared__ float tile[frames][channels];
    for (int k = lane; k < frames * channels; k += blockDim.x) {
        const int frame = k / channels;
        const int ch = k % channels;
        tile[frame][ch] = samples[s * frames * channels + k];
    }
    __syncthreads();
    // Fourteen lanes compute channel summaries. The remaining
    // lanes still reach both barriers below.
    __shared__ float means[channels];
    if (lane < channels) {
        float sum = 0.0f;
        for (int t = 0; t < frames; ++t)
            sum += tile[t][lane];
        means[lane] = sum / frames;
    }
    __syncthreads();
    // A tiny temporal descriptor: deviation from the mean
    // and last minus first. It uses no learned weights.
    __shared__ float change[channels];
    __shared__ float deviation[channels];
    if (lane < channels) {
        float distance = 0.0f;
        for (int t = 0; t < frames; ++t) {
            distance += fabsf(tile[t][lane] - means[lane]);
        }
        deviation[lane] = distance / frames;
        change[lane] = tile[frames-1][lane] - tile[0][lane];
    }
    __syncthreads();

    if (lane < channels) {
        // Keep one number per channel, attenuating jitter.
        const float stable = means[lane] / (1.0f + deviation[lane]);
        row[lane] = clip(stable);
    }

    // Two spare lanes summarize the whole sensor.
    if (lane == channels) {
        float meanChange = 0.0f;
        for (int c = 0; c < channels; ++c) {
            meanChange += change[c];
        }
        row[14] = clip(meanChange / channels);
    }

    if (lane == channels + 1) {
        float peak = 0.0f;
        for (int c = 0; c < channels; ++c) {
            peak = fmaxf(peak, deviation[c]);
        }
        row[15] = peak / (1.0f + peak);
    }
}

// The caller owns a ring of six entries, each holding width floats.
// Use one block of 64 threads and a slot in [0, history).
extern "C" __global__ void project(const float* rows, int sensors, int newest, float* ring) {
    const int j = threadIdx.x;
    if (j >= width) return;
    const int channel = j % features;
    float sum = 0.0f;
    int count = 0;
    for (int s = 0; s < sensors; ++s) {
        const float* row = rows + s * span;
        if (row[17] == 0.0f) continue;
        const float v = row[channel];
        sum += j < 16 ? v : j < 32 ? v*v : fabsf(v);
        ++count;
    }
    // Each new input overwrites one slot. Older entries stay put.
    const float feature = count ? sum / count : 0.0f;
    ring[newest * width + j] = feature;
}

// One block of 192 threads. valid in [1, 6] includes newest.
extern "C" __global__ void recurrent(const float* ring, int newest, int valid, float* scores) {
    const int j = threadIdx.x / 4;
    const int lane = threadIdx.x % 4;
    float state = 0.0f;
    const int first = (newest + history + 1 - valid) % history;
    for (int step = 0; step < valid; ++step) {
        const int slot = (first + step) % history;
        const float* input = ring + slot * width;
        float partial = 0.0f;
        for (int k = lane; k < width; k += 4) {
            const float weight = (k == j) ? 1.0f : 0.015625f;
            partial += weight * input[k];
        }
        constexpr unsigned mask = 0xffffffffu;
        partial += __shfl_down_sync(mask, partial, 2, 4);
        partial += __shfl_down_sync(mask, partial, 1, 4);
        // Only the first lane owns the complete sum. All lanes
        // remain active for the next iteration of the loop.
        if (lane == 0) {
            state = 0.75f * state + 0.25f * clip(partial);
        }
    }
    if (lane == 0) scores[j] = state;
}

// Host launch sketch, for one CUDA stream:
// Validate counts, active stream and buffer sizes before launching.
// On a new record reset valid and newest. Then append this window:
// newest = (newest + 1) % 6; valid = min(valid + 1, 6);
// routes<<<sensors, 32, 0, stream>>>(samples, present, arrived, rows);
// project<<<1, 64, 0, stream>>>(rows, sensors, newest, ring);
// recurrent<<<1, 192, 0, stream>>>(ring, newest, valid, scores);
// Check launch errors. Do not reuse live buffers from another stream.
// Read 48 scores after the stream has finished.
