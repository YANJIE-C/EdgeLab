#!/usr/bin/env bash
# EdgeLab macOS / Linux One-Click Setup & Optional Full Ecosystem Installer
# Minimal mode (default): Only needs Node.js >= 20 (built-in WASM C++17 + Monaco).
# Full mode (--full): Also installs/syncs VS Code + curated extensions & Zotero bridge guide.
#
# Usage (even from an empty directory):
#   curl -fsSL https://raw.githubusercontent.com/YANJIE-C/EdgeLab/main/scripts/setup.sh | bash
#   bash scripts/setup.sh --full

set -euo pipefail

FULL=0
WITH_VSCODE=0
WITH_ZOTERO=0
NO_SHORTCUT=0
NO_START=0
DRY_RUN=0
TARGET_DIR="${EDGELAB_DIR:-EdgeLab}"
REPO_URL="${EDGELAB_REPO:-https://github.com/YANJIE-C/EdgeLab.git}"

for arg in "$@"; do
  case "$arg" in
    --full) FULL=1; WITH_VSCODE=1; WITH_ZOTERO=1 ;;
    --with-vscode) WITH_VSCODE=1 ;;
    --with-zotero) WITH_ZOTERO=1 ;;
    --no-shortcut) NO_SHORTCUT=1 ;;
    --no-start) NO_START=1 ;;
    --dry-run) DRY_RUN=1 ;;
    *) echo "Unknown option: $arg"; exit 2 ;;
  esac
done

step() { printf '\n==> %s\n' "$1"; }
ok()   { printf '  [OK] %s\n' "$1"; }
warn() { printf '  [!]  %s\n' "$1"; }

echo "============================================================"
echo "  EdgeLab 一键部署工具 ($(uname -s))"
if [ "$FULL" -eq 1 ]; then
  echo "  模式：完全体（核心 + VS Code 插件 + Zotero 桥接指引 + 桌面快捷方式）"
else
  echo "  模式：精简极速版（仅需 Node.js >= 20，零外置工具即可运行 + 桌面快捷方式）"
fi
echo "============================================================"

# 1. Locate or clone repo
step "1/4 定位或克隆 EdgeLab 仓库"
SCRIPT_DIR=""
if [ -n "${BASH_SOURCE[0]:-}" ] && [ -f "${BASH_SOURCE[0]}" ]; then
  SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
fi

REPO_ROOT=""
if [ -n "$SCRIPT_DIR" ] && [ -f "$SCRIPT_DIR/../package.json" ]; then
  REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
elif [ -f "./package.json" ] && grep -q '"edgelab-studio"' ./package.json; then
  REPO_ROOT="$(pwd)"
fi

if [ -z "$REPO_ROOT" ]; then
  if ! command -v git >/dev/null 2>&1; then
    echo "未检测到 git，请先安装 git（macOS: xcode-select --install；Ubuntu: sudo apt install git）"
    exit 1
  fi
  if [ -f "$TARGET_DIR/package.json" ]; then
    ok "检测到已有目录：$TARGET_DIR"
  elif [ "$DRY_RUN" -eq 1 ]; then
    ok "[DryRun] git clone $REPO_URL $TARGET_DIR"
  else
    git clone "$REPO_URL" "$TARGET_DIR"
    ok "已克隆到 $TARGET_DIR"
  fi
  REPO_ROOT="$(pwd)/$TARGET_DIR"
else
  ok "已在 EdgeLab 仓库目录：$REPO_ROOT"
fi

[ "$DRY_RUN" -eq 1 ] || cd "$REPO_ROOT"

# 2. Check Node.js >= 20
step "2/4 检查 Node.js >= 20"
NODE_MAJOR=0
if command -v node >/dev/null 2>&1; then
  NODE_VER="$(node -v | sed 's/^v//')"
  NODE_MAJOR="${NODE_VER%%.*}"
  ok "检测到 Node.js v$NODE_VER"
fi

if [ "$NODE_MAJOR" -lt 20 ]; then
  if [ "$(uname -s)" = "Darwin" ] && command -v brew >/dev/null 2>&1; then
    if [ "$DRY_RUN" -eq 1 ]; then
      ok "[DryRun] brew install node@22"
    else
      warn "正在通过 Homebrew 安装 Node.js..."
      brew install node
    fi
  elif [ "$DRY_RUN" -eq 1 ]; then
    ok "[DryRun] 需要 Node.js >= 20"
  else
    echo "需要 Node.js >= 20。推荐使用 nvm 或包管理器安装："
    echo "  macOS:  brew install node"
    echo "  Ubuntu: curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs"
    exit 1
  fi
fi

# 3. Install dependencies & build
step "3/4 安装依赖与构建前端（含内置 WASM C++17 编译器与 Monaco）"
if [ "$DRY_RUN" -eq 1 ]; then
  ok "[DryRun] pnpm/npm install --ignore-scripts && node tools/build.mjs"
else
  if command -v pnpm >/dev/null 2>&1; then
    pnpm install --frozen-lockfile --ignore-scripts || pnpm install --ignore-scripts
  else
    npm install --ignore-scripts --no-audit --no-fund
  fi
  node tools/build.mjs
  ok "依赖安装与前端构建完成！"
fi

# 4. Optional VS Code, Zotero & Desktop Shortcut
step "4/4 可选生态与桌面快捷方式"
if [ "$WITH_VSCODE" -eq 1 ]; then
  if ! command -v code >/dev/null 2>&1 && [ "$(uname -s)" = "Darwin" ] && command -v brew >/dev/null 2>&1; then
    [ "$DRY_RUN" -eq 1 ] && ok "[DryRun] brew install --cask visual-studio-code" || brew install --cask visual-studio-code || true
  fi
  if command -v code >/dev/null 2>&1; then
    if [ "$DRY_RUN" -eq 1 ]; then
      ok "[DryRun] 同步 .vscode/extensions.json 推荐插件"
    else
      EXTS="$(node -e "const j=require('./.vscode/extensions.json');console.log((j.recommendations||[]).join(' '))")"
      for ext in $EXTS; do
        echo "  Installing VS Code extension: $ext"
        code --install-extension "$ext" || true
      done
      ok "VS Code 推荐插件同步完成！"
    fi
  else
    warn "未检测到 VS Code CLI (code)；你仍可直接使用 EdgeLab 内置 Monaco 编辑器。"
  fi
else
  ok "未启用 VS Code 自动同步（如需同步内置插件可加 --with-vscode）。"
fi

if [ "$WITH_ZOTERO" -eq 1 ]; then
  if [ "$(uname -s)" = "Darwin" ] && [ ! -d "/Applications/Zotero.app" ] && command -v brew >/dev/null 2>&1; then
    [ "$DRY_RUN" -eq 1 ] && ok "[DryRun] brew install --cask zotero" || brew install --cask zotero || true
  fi
  ok "内置 Zotero 桥接插件位于：plugins/zotero/EdgeLab-for-Zotero-1.2.1.xpi"
  echo "  -> Zotero 开启本地 API：设置 -> 高级 -> 允许此计算机上的其他应用程序与 Zotero 通信"
  echo "  -> 安装插件：工具 -> 插件 -> Install Add-on From File -> 选择上述 .xpi"
fi

if [ "$NO_SHORTCUT" -eq 0 ]; then
  if [ "$DRY_RUN" -eq 1 ]; then
    ok "[DryRun] 创建桌面快捷方式（macOS: ~/Desktop/EdgeLab.command · Linux: ~/Desktop/EdgeLab.desktop）"
  else
    SHORTCUT_PATH="$(node -e "import('./core/shortcut.mjs').then(m=>m.createDesktopShortcut()).then(r=>console.log(r.path)).catch(()=>{})" 2>/dev/null || true)"
    if [ -n "$SHORTCUT_PATH" ]; then
      ok "已创建桌面快捷方式：$SHORTCUT_PATH"
    else
      warn "桌面快捷方式跳过（可稍后在 EdgeLab 设置 -> 生成桌面快捷方式 中一键创建）。"
    fi
  fi
fi

if [ "$DRY_RUN" -eq 1 ]; then
  ok "[DryRun] 全部检查完成，未修改系统环境。"
  exit 0
fi

node tools/doctor.mjs || true

if [ "$NO_START" -eq 0 ]; then
  PORT="${EDGELAB_PORT:-17640}"
  echo ""
  echo "正在启动 EdgeLab -> http://127.0.0.1:${PORT}/  （按 Ctrl+C 停止）"
  exec node server.mjs
fi
