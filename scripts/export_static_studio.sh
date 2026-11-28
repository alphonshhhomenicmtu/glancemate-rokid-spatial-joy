#!/usr/bin/env bash
# Build dist-static/ as a ModelScope Static Studio root for GlanceMate.
# Copies the docs showcase. Does not change docs/index.html or call any network.
# ms_deploy.json matches the static bundle in modelscope-ai-game-s3. No secrets.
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

# The docs page links one level up to the store kit. That path is not in this bundle.
python3 - "$OUT/index.html" << 'PY'
import sys
from pathlib import Path
path = Path(sys.argv[1])
text = path.read_text(encoding="utf-8")
old = 'href="../ROKID_STORE_SUBMISSION_KIT.md"'
new = 'href="https://github.com/alphonshhhomenicmtu/glancemate-rokid-spatial-joy/blob/main/ROKID_STORE_SUBMISSION_KIT.md"'
if old in text:
    path.write_text(text.replace(old, new, 1), encoding="utf-8")
elif new not in text:
    raise SystemExit("store-kit link missing in exported index.html")
PY

# Same static shape as domestic/modelscope-ai-game-s3/dist-static/ms_deploy.json.
# No port, no sdk_version, no environment_variables, no keys.
cat > "$OUT/ms_deploy.json" << 'EOF'
{
  "$schema": "https://modelscope.cn/api/v1/studios/deploy_schema.json",
  "sdk_type": "static",
  "resource_configuration": "platform/2v-cpu-16g-mem",
  "base_image": "ubuntu22.04-py311-torch2.9.1-modelscope1.35.0"
}
EOF

python3 - "$OUT" "$ROOT/../modelscope-ai-game-s3/dist-static/ms_deploy.json" << 'PY'
import json, sys
from pathlib import Path
out = Path(sys.argv[1])
reference = Path(sys.argv[2])
need = [
    "index.html",
    "demo-narrated-1080p.mp4",
    "hud-menu-translate.png",
    "hud-receipt-split.png",
    "hud-allergen-alert.png",
    "store-icon-512.png",
    "ms_deploy.json",
]
missing = [name for name in need if not (out / name).is_file()]
if missing:
    raise SystemExit("missing: " + ", ".join(missing))
cfg = json.loads((out / "ms_deploy.json").read_text(encoding="utf-8"))
ref = json.loads(reference.read_text(encoding="utf-8"))
if cfg != ref:
    raise SystemExit("ms_deploy.json does not match the ModelScope static reference")
if cfg.get("sdk_type") != "static" or "base_image" not in cfg or "port" in cfg:
    raise SystemExit("static ms_deploy.json failed local schema shape check")
html = (out / "index.html").read_text(encoding="utf-8")
for ref_name in ("demo-narrated-1080p.mp4", "hud-menu-translate.png", "hud-receipt-split.png", "store-icon-512.png"):
    if ref_name not in html:
        raise SystemExit("index.html does not reference " + ref_name)
if 'href="../ROKID_STORE_SUBMISSION_KIT.md"' in html:
    raise SystemExit("exported index.html still points outside the static root")
print("dist-static ready:", out)
PY
