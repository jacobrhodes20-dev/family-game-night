#!/usr/bin/env python3
"""Build a game page from its template.

  python3 dev/build.py <template> <output.html> <key source>

<key source> is either a sealed-key file (one line, already sealed: reversed base64 of the
JSON answer key) or  from:<built html>  to reuse the key already inside a built page, so a
page can be rebuilt without anyone ever opening its answer key.

The same file is also written to dev/serve/index.html for the Playwright tests
(serve it with:  cd dev/serve && python3 -m http.server 8771).

Seal a new key (never print the JSON):
  python3 -c "import json,base64,sys;print(base64.b64encode(json.dumps(json.load(open(sys.argv[1]))).encode()).decode()[::-1])" key.json > key.txt
"""
import os, re, sys
tpl, out, src = sys.argv[1:4]
if src.startswith("from:"):
    m = re.search(r'const KEY="([^"]*)"', open(src[5:], encoding="utf-8").read())
    if not m: sys.exit("no KEY found in " + src[5:])
    key = m.group(1)
else:
    key = open(src, encoding="utf-8").read().strip()
html = open(tpl, encoding="utf-8").read()
assert html.count("__KEY__") == 1, "template must contain __KEY__ exactly once"
html = html.replace("__KEY__", key)
open(out, "w", encoding="utf-8").write(html)
here = os.path.dirname(os.path.abspath(__file__))
os.makedirs(os.path.join(here, "serve"), exist_ok=True)
open(os.path.join(here, "serve", "index.html"), "w", encoding="utf-8").write(html)
print("built", out)
