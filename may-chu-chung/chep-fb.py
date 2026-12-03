#!/usr/bin/env python3
"""Chép may-chu-chung/fb-dong-bo.js vào các trang dùng nó (thay khối "// ===== Máy chủ chung Firebase" ... "})();")."""
import pathlib, sys
goc = pathlib.Path(__file__).resolve().parent
src = (goc / "fb-dong-bo.js").read_text(encoding="utf-8").rstrip("\n") + "\n"
trang = sys.argv[1:] or ["dung-cu-an-toan/index.html", "muon-tra-dcat/index.html"]
for t in trang:
    p = goc.parent / t
    s = p.read_text(encoding="utf-8")
    a = s.index("// ===== Máy chủ chung Firebase")
    b = s.index("\n})();\n", a) + len("\n})();\n")
    p.write_text(s[:a] + src + s[b:], encoding="utf-8")
    print("đã chép vào", t)
