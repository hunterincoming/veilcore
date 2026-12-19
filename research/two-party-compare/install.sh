#!/bin/sh
# One-time setup for the two-computer demo. RESEARCH DEMO.
# Tested: Linux x86-64 (Ubuntu 24.04), from a fresh clone, 19 Dec 2026. NOT tested on macOS
# (the macOS branches are what should work, not something that has been run) and not on ARM Linux.
#
#   sh research/two-party-compare/install.sh          (run from anywhere inside the clone)
#
# What it does, in order. It writes only to: the clone itself (node_modules, contract/src/managed),
# ~/.veilcore-compactc-0.31.1 (the compiler, Linux only) and ~/.veilcore-compare-engine (the
# engine; VC2PC_ENGINE_DIR changes it).
#   1. checks Node 22.18 or later, git, cmake, a C++ compiler
#   2. `npm ci` at the repository root, only if node_modules is missing (that is the repo's own
#      lockfile install; it does not upgrade npm and does not run `npm audit fix`)
#   3. compiles ONLY the claims contract's code with `--skip-zk` (about a second) into
#      contract/src/managed/veilcore-claims (git-ignored; no contract source is changed). The
#      demo needs it for the laboratory signature check. Linux x86-64: downloads the pinned
#      compiler 0.31.1 and checks its SHA-256 (same file and hash as docs/reproduce-build.md).
#   4. builds the emp-ag engine at its three pinned commits (install-engine.sh), 5 to 10 minutes
# and prints the one line to put in your shell: export VC2PC_EMP=...
set -eu

here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
engine_dir="${VC2PC_ENGINE_DIR:-$HOME/.veilcore-compare-engine}"
fail() { echo "install: $*" >&2; exit 1; }

command -v node >/dev/null 2>&1 || fail "Node is missing; install Node 22.18 or later (the repo's .nvmrc says 24.11.1; either works for this demo)"
node -e 'const [a,b]=process.versions.node.split(".").map(Number); process.exit(a>22||(a===22&&b>=18)?0:1)' || fail "Node $(node -v) is too old; 22.18 or later is needed"
command -v git >/dev/null 2>&1 || fail "git is missing"
command -v npm >/dev/null 2>&1 || fail "npm is missing"

if [ ! -d "$root/node_modules" ]; then
  echo "== npm ci at the repository root (a few minutes) =="
  (cd "$root" && npm ci --no-audit --no-fund)
else
  echo "== node_modules is there; skipping npm ci =="
fi

echo "== the claims contract's code (laboratory signature check) =="
managed="$root/contract/src/managed/veilcore-claims"
if [ -f "$managed/contract/index.js" ]; then
  echo "already compiled: $managed"
else
  want="0.31.1"
  compactc=""
  if command -v compactc >/dev/null 2>&1 && [ "$(compactc --version 2>/dev/null | head -1)" = "$want" ]; then
    compactc="$(command -v compactc)"
  elif [ "$(uname -s)-$(uname -m)" = "Linux-x86_64" ]; then
    dir="$HOME/.veilcore-compactc-$want"
    if [ ! -x "$dir/compactc" ]; then
      command -v curl >/dev/null 2>&1 || fail "curl is missing"
      command -v unzip >/dev/null 2>&1 || fail "unzip is missing"
      command -v sha256sum >/dev/null 2>&1 || fail "sha256sum is missing"
      zip="$dir.zip"
      curl -fsSL --retry 3 -o "$zip" "https://github.com/midnightntwrk/compact/releases/download/compactc-v$want/compactc_v${want}_x86_64-unknown-linux-musl.zip"
      echo "e291b4bab4d4e857707008f8b1c25c2b8e0c843f6c737d0ee6c0d9ac69a6bbfb  $zip" | sha256sum -c - || fail "the compiler download does not match its pinned hash; not used"
      mkdir -p "$dir" && unzip -q -o "$zip" -d "$dir"
    fi
    compactc="$dir/compactc"
  elif command -v compact >/dev/null 2>&1 && [ "$(compact compile --version 2>/dev/null | head -1)" = "$want" ]; then
    compactc="compact compile"
  else
    fail "no compiler $want found. On macOS, from docs/reproduce-build.md: curl --proto '=https' --tlsv1.2 -LsSf https://github.com/midnightntwrk/compact/releases/download/compact-v0.5.3/compact-installer.sh | sh ; then open a new terminal, run: compact update $want ; then run this script again. (Not tested here.)"
  fi
  # shellcheck disable=SC2086
  $compactc --skip-zk "$root/contract/src/veilcore-claims.compact" "$managed"
  [ -f "$managed/contract/index.js" ] || fail "the claims contract did not compile"
  echo "compiled: $managed"
fi

echo "== the engine (emp-ag) =="
sh "$here/install-engine.sh" "$engine_dir"

echo
echo "Done. In every terminal where you run the demo:"
echo "  export VC2PC_EMP=$engine_dir/build-vc/vc2pc-emp"
echo "Then see 'Try it with a friend on one network' in research/two-party-compare/README.md"
