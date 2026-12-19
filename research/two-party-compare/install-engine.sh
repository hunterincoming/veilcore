#!/bin/sh
# Build the emp-ag engine this folder runs under, at the three pinned commits, into one
# folder. RESEARCH DEMO. Tested on Linux x86-64 (Ubuntu 24.04) only. NOT tested on macOS:
# the macOS lines below are what should work, not something that has been run.
#
#   sh install-engine.sh [TARGET_DIR]        (default: $HOME/.veilcore-compare-engine)
#
# Needs: git, cmake 3.25 or later, a C++20 compiler (g++ 12+ or clang 15+), OpenSSL 3 with
# its headers, make. Linux (Debian, Ubuntu): sudo apt install git cmake g++ libssl-dev make
# macOS: xcode-select --install; brew install cmake openssl@3   (then OPENSSL_ROOT_DIR is
# set below from brew, when brew is there).
# Nothing is installed outside TARGET_DIR. Takes about 5 to 10 minutes on 2 cores.
# It prints, last, the line to run: export VC2PC_EMP=...
set -eu

TOOL=a86af26cce26081565f66f76508a75358c6d54ba
OT=5215f259f9fddac0f05f98b858ec056fa5d8d6e9
AG=2f7c1e903e1cc86149a89e20d3ac0e5df378d616
here="$(cd "$(dirname "$0")" && pwd)"
target="${1:-$HOME/.veilcore-compare-engine}"

need() { command -v "$1" >/dev/null 2>&1 || { echo "missing: $1 ($2)" >&2; exit 1; }; }
need git "install git"
need cmake "install cmake 3.25 or later"
need make "install make"
if ! command -v c++ >/dev/null 2>&1 && ! command -v g++ >/dev/null 2>&1 && ! command -v clang++ >/dev/null 2>&1; then
  echo "missing: a C++20 compiler (g++ 12+ or clang 15+)" >&2; exit 1
fi
cmake_v="$(cmake --version | head -1 | sed 's/[^0-9.]//g')"
case "$cmake_v" in
  3.2[5-9]*|3.[3-9]*|[4-9].*) ;;
  *) echo "cmake $cmake_v is too old; 3.25 or later is needed" >&2; exit 1 ;;
esac

extra=""
if [ "$(uname)" = "Darwin" ] && command -v brew >/dev/null 2>&1 && brew --prefix openssl@3 >/dev/null 2>&1; then
  extra="-DOPENSSL_ROOT_DIR=$(brew --prefix openssl@3)"
fi

mkdir -p "$target/src" "$target/prefix"
prefix="$target/prefix"
fetch() { # name url commit
  d="$target/src/$1"
  if [ ! -d "$d/.git" ]; then git init -q "$d" && git -C "$d" remote add origin "$2"; fi
  if [ "$(git -C "$d" rev-parse -q --verify HEAD 2>/dev/null || true)" != "$3" ]; then
    git -C "$d" fetch -q --depth 1 origin "$3"
    git -C "$d" checkout -q --detach "$3"
  fi
  [ "$(git -C "$d" rev-parse HEAD)" = "$3" ] || { echo "$1 is not at the pinned commit $3" >&2; exit 1; }
}
fetch emp-tool https://github.com/emp-toolkit/emp-tool "$TOOL"
fetch emp-ot   https://github.com/emp-toolkit/emp-ot   "$OT"
fetch emp-ag   https://github.com/emp-toolkit/emp-ag   "$AG"

jobs="$(nproc 2>/dev/null || sysctl -n hw.ncpu 2>/dev/null || echo 2)"
build() { # name srcdir extra...
  n="$1"; s="$2"; shift 2
  cmake -S "$s" -B "$target/build-$n" -DCMAKE_BUILD_TYPE=Release -DCMAKE_INSTALL_PREFIX="$prefix" -DCMAKE_PREFIX_PATH="$prefix" $extra "$@" >"$target/build-$n.log" 2>&1
  cmake --build "$target/build-$n" -j "$jobs" >>"$target/build-$n.log" 2>&1 || { echo "build of $n failed; see $target/build-$n.log" >&2; exit 1; }
}
echo "building emp-tool ..."; build tool "$target/src/emp-tool"; cmake --install "$target/build-tool" >/dev/null
echo "building emp-ot ...";   build ot   "$target/src/emp-ot";   cmake --install "$target/build-ot"   >/dev/null
echo "building the engine wrapper ..."
build vc "$here/engine-emp" -DEMP_AG_DIR="$target/src/emp-ag"
bin="$target/build-vc/vc2pc-emp"
[ -x "$bin" ] || { echo "the engine did not build; see $target/build-vc.log" >&2; exit 1; }
echo
echo "built: $bin"
echo "run:   export VC2PC_EMP=$bin"
