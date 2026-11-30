#!/usr/bin/env bash
# Dựng DungCuAnToanDien.exe cho Windows 10/11 trên Linux.
# Cần: sudo apt-get install gcc-mingw-w64-x86-64 binutils-mingw-w64-x86-64; python3 + Pillow.
set -euo pipefail
cd "$(dirname "$0")"
rm -rf build; mkdir -p build
WEB=../dung-cu-an-toan
python3 - "$WEB" <<'PY'
import sys, os
from PIL import Image
web = sys.argv[1]
files = ["index.html", "icon-192.png", "icon-512.png", "manifest.webmanifest"]
out = ["// Tự sinh bởi build-exe.sh — không sửa tay.", "typedef struct { const wchar_t *name; const unsigned char *data; unsigned int len; } EmbeddedFile;"]
for i, f in enumerate(files):
    b = open(os.path.join(web, f), "rb").read()
    out.append(f"static const unsigned char f{i}[] = {{" + ",".join(str(x) for x in b) + "};")
out.append("static const EmbeddedFile embedded_files[] = {" + ",".join(f'{{L"{f}", f{i}, {len(open(os.path.join(web,f),"rb").read())}}}' for i, f in enumerate(files)) + "};")
out.append(f"#define EMBEDDED_COUNT {len(files)}u")
open("build/embedded.h", "w").write("\n".join(out) + "\n")
Image.open(os.path.join(web, "icon-512.png")).save("build/app.ico", sizes=[(16,16),(24,24),(32,32),(48,48),(64,64),(128,128),(256,256)])
PY
x86_64-w64-mingw32-windres app.rc -O coff -o build/app.res
x86_64-w64-mingw32-gcc -O2 -municode -mwindows -Wall -Wextra -Werror -Ibuild \
  main.c build/app.res -o DungCuAnToanDien.exe -lshell32 -ladvapi32 -s
echo "OK: $(pwd)/DungCuAnToanDien.exe"
