# Nature Paper X-Ray in EdgeLab

EdgeLab includes a pinned subset of [Yuan1z0825/nature-skills](https://github.com/Yuan1z0825/nature-skills/tree/f8896bc3cd762aedb1cd5297174574ea9e36da18), revision `f8896bc3cd762aedb1cd5297174574ea9e36da18`.

The [Apache License 2.0](LICENSE), the [nature-paper-xray](skills/nature-paper-xray/) directory (manifest version 1.0.0), and the shared [paper-type taxonomy](skills/nature-shared/core/paper-type-taxonomy.md) are from that revision, copied without edits. Copyright and attribution remain with the original contributors. EdgeLab is an independent integration.

The integration reads the skill, both reading references and the shared taxonomy as UTF-8 text. It does not install an agent globally, execute upstream scripts, or fetch skills at runtime. EdgeLab supplies the extraction, consent, mentor isolation, report layout and source links separately. See [the integration notes](../../docs/PAPER_XRAY.md).

For an upgrade, compare the upstream license, notices and referenced files, review changes to the teaching protocol and any requested permissions, update the pinned revision in the service and source link, then repeat the offline tests. Keep upstream text and license together.
