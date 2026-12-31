#!/usr/bin/env bash
# Build dist-static/ as a self-contained ModelScope Static Studio root for GlanceMate.
# Copies the docs showcase. Does not change docs/index.html or call any network.
# Strictly zero external sibling paths and zero secrets.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT="$ROOT/dist-static"

rm -rf "$OUT"
mkdir -p "$OUT"

cp "$ROOT/docs/index.html" "$OUT/index.html"
cp "$ROOT/docs/demo-sandbox.html" "$OUT/demo-sandbox.html"
cp "$ROOT/docs/demo-narrated-1080p.mp4" "$OUT/demo-narrated-1080p.mp4"
cp "$ROOT/docs/hud-menu-translate.png" "$OUT/hud-menu-translate.png"
cp "$ROOT/docs/hud-receipt-split.png" "$OUT/hud-receipt-split.png"
cp "$ROOT/docs/hud-allergen-alert.png" "$OUT/hud-allergen-alert.png"
cp "$ROOT/docs/store-icon-512.png" "$OUT/store-icon-512.png"

# Ensure no relative parent-directory links remain in exported HTML
python3 - "$OUT/index.html" << 'PY'
import sys
from pathlib import Path
path = Path(sys.argv[1])
text = path.read_text(encoding="utf-8")
old = 'href="../ROKID_STORE_SUBMISSION_KIT.md"'
new = 'href="https://github.com/alphonshhhomenicmtu/glancemate-rokid-spatial-joy/blob/main/ROKID_STORE_SUBMISSION_KIT.md"'
if old in text:
    path.write_text(text.replace(old, new), encoding="utf-8")
elif new not in text:
    raise SystemExit("store-kit link missing in exported index.html")
PY

# Self-contained ModelScope static deployment descriptor (no port, no env vars, no secrets)
cat > "$OUT/ms_deploy.json" << 'EOF'
{
  "$schema": "https://modelscope.cn/api/v1/studios/deploy_schema.json",
  "sdk_type": "static",
  "resource_configuration": "platform/2v-cpu-16g-mem",
  "base_image": "ubuntu22.04-py311-torch2.9.1-modelscope1.35.0"
}
EOF

# Self-contained schema & zero-broken-link verification across all exported HTML files
python3 - "$OUT" << 'PY'
import json
import re
import sys
from pathlib import Path

out = Path(sys.argv[1])
need = [
    "index.html",
    "demo-sandbox.html",
    "demo-narrated-1080p.mp4",
    "hud-menu-translate.png",
    "hud-receipt-split.png",
    "hud-allergen-alert.png",
    "store-icon-512.png",
    "ms_deploy.json",
]
missing = [name for name in need if not (out / name).is_file()]
if missing:
    raise SystemExit("missing exported files: " + ", ".join(missing))

cfg = json.loads((out / "ms_deploy.json").read_text(encoding="utf-8"))
expected_keys = {"$schema", "sdk_type", "resource_configuration", "base_image"}
if set(cfg.keys()) != expected_keys:
    raise SystemExit(f"unexpected ms_deploy.json keys: {sorted(cfg.keys())}")
if cfg.get("sdk_type") != "static" or "port" in cfg or "environment_variables" in cfg:
    raise SystemExit("static ms_deploy.json failed local schema shape check")

# Verify zero broken local links (href / src / poster) across every exported HTML page
for html_name in ("index.html", "demo-sandbox.html"):
    html = (out / html_name).read_text(encoding="utf-8")
    if "glancemate-deck.pdf" in html:
        raise SystemExit(f"{html_name} still references unexported glancemate-deck.pdf")
    if 'href="../' in html or 'src="../' in html:
        raise SystemExit(f"{html_name} contains parent-directory link outside dist-static/")
    for match in re.finditer(r'(?:href|src|poster)="([^"]+)"', html):
        target = match.group(1)
        if target.startswith(("http://", "https://", "data:", "#", "mailto:")):
            continue
        if not (out / target).is_file():
            raise SystemExit(f"broken local link in {html_name}: {target}")

print("dist-static ready (0 broken links):", out)
PY
