#!/usr/bin/env bash
# Dựng file cài iOS (.ipa, CHƯA KÝ) trên Linux, không cần Xcode.
# Cần: clang, lld (sudo apt-get install clang lld), python3 + Pillow.
# File .ipa phải được ký bằng Apple ID khi cài (Sideloadly / AltStore...).
set -euo pipefail
cd "$(dirname "$0")"
NAME=DungCuAnToan
OUT=build; APP="$OUT/Payload/$NAME.app"
rm -rf "$OUT"; mkdir -p "$APP"

clang -target arm64-apple-ios14.0 -fobjc-runtime=ios-14.0 -fblocks -fno-objc-arc -O2 -nostdinc \
  -Wall -Werror -c main.m -o "$OUT/main.o"
ld64.lld-18 -arch arm64 -platform_version ios 14.0 17.0 -dead_strip -fixup_chains -adhoc_codesign \
  -o "$APP/$NAME" "$OUT/main.o" sdk/*.tbd

cp ../dung-cu-an-toan/index.html "$APP/index.html"
python3 - "$APP" "$NAME" <<'PY'
import sys, plistlib
from PIL import Image, ImageDraw
app, name = sys.argv[1], sys.argv[2]
def icon(sz):
    S = sz * 4; im = Image.new("RGB", (S, S), (31, 95, 191)); d = ImageDraw.Draw(im)
    f = lambda x, y: (S * x, S * y)
    d.polygon([f(.5,.14),f(.80,.26),f(.78,.55),f(.5,.88),f(.22,.55),f(.20,.26)], fill=(255,255,255))
    d.polygon([f(.55,.24),f(.36,.55),f(.49,.55),f(.43,.78),f(.65,.45),f(.52,.45),f(.58,.24)], fill=(245,180,0))
    return im.resize((sz, sz), Image.LANCZOS)
for fn, sz in [("AppIcon60x60@2x.png",120),("AppIcon60x60@3x.png",180),
               ("AppIcon76x76@2x~ipad.png",152),("AppIcon83.5x83.5@2x~ipad.png",167)]:
    icon(sz).save(f"{app}/{fn}")
info = {
  "CFBundleDevelopmentRegion": "vi",
  "CFBundleDisplayName": "DC an toàn điện",
  "CFBundleName": name,
  "CFBundleExecutable": name,
  "CFBundleIdentifier": "com.dungcuantoandien.app",
  "CFBundleInfoDictionaryVersion": "6.0",
  "CFBundlePackageType": "APPL",
  "CFBundleShortVersionString": "1.6.1",
  "CFBundleVersion": "8",
  "NSCameraUsageDescription": "Dùng camera để quét tem mã QR trên dụng cụ an toàn.",
  "NSPhotoLibraryUsageDescription": "Chọn ảnh chụp tem mã QR.",
  "CFBundleSupportedPlatforms": ["iPhoneOS"],
  "DTPlatformName": "iphoneos",
  "DTPlatformVersion": "17.0",
  "DTSDKName": "iphoneos17.0",
  "MinimumOSVersion": "14.0",
  "LSRequiresIPhoneOS": True,
  "UIDeviceFamily": [1, 2],
  "UIRequiredDeviceCapabilities": ["arm64"],
  "UILaunchScreen": {},
  "UIStatusBarStyle": "UIStatusBarStyleDefault",
  "UISupportedInterfaceOrientations": ["UIInterfaceOrientationPortrait","UIInterfaceOrientationLandscapeLeft","UIInterfaceOrientationLandscapeRight"],
  "UISupportedInterfaceOrientations~ipad": ["UIInterfaceOrientationPortrait","UIInterfaceOrientationPortraitUpsideDown","UIInterfaceOrientationLandscapeLeft","UIInterfaceOrientationLandscapeRight"],
  "CFBundleIcons": {"CFBundlePrimaryIcon": {"CFBundleIconFiles": ["AppIcon60x60"]}},
  "CFBundleIcons~ipad": {"CFBundlePrimaryIcon": {"CFBundleIconFiles": ["AppIcon60x60","AppIcon76x76","AppIcon83.5x83.5"]}},
}
with open(f"{app}/Info.plist", "wb") as fh: plistlib.dump(info, fh, fmt=plistlib.FMT_BINARY)
open(f"{app}/PkgInfo", "w").write("APPL????")
PY
(cd "$OUT" && rm -f ../$NAME.ipa && zip -qr -X ../$NAME.ipa Payload)
echo "OK: $(pwd)/$NAME.ipa"
