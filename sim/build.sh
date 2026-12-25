#!/usr/bin/env bash
# Compiles the voidbot engine to WebAssembly. Needs Emscripten (emcc) on the PATH.
set -euo pipefail
cd "$(dirname "$0")/.."
engine=third_party/voidbot/engine
out=src/sim/generated
cache=node_modules/.cache/droid-engine
mkdir -p "$out" "$cache"

flags=(-std=c++17 -O2 -fwasm-exceptions "-I$engine")
objects=()
sources=()
for source in "$engine"/src/*.cpp "$engine"/circuits/*.cpp "$engine"/gen/*.cpp sim/bridge.cpp; do
  object="$cache/$(basename "$(dirname "$source")")-$(basename "$source" .cpp).o"
  objects+=("$object")
  [[ "$object" -nt "$source" ]] || sources+=("$source" "$object")
done
if ((${#sources[@]})); then
  printf '%s\0' "${sources[@]}" |
    xargs -0 -n 2 -P "$(nproc 2>/dev/null || sysctl -n hw.ncpu)" \
      sh -c 'em++ '"${flags[*]}"' -c "$0" -o "$1"'
fi

em++ "${flags[@]}" "${objects[@]}" -o "$out/engine.js" \
  -sMODULARIZE=1 -sEXPORT_ES6=1 -sENVIRONMENT=web,worker,node \
  -sALLOW_MEMORY_GROWTH=1 -sFILESYSTEM=0 -sSTACK_SIZE=1MB \
  -sEXPORTED_RUNTIME_METHODS=ccall,cwrap,HEAPF32
ls -l "$out"
