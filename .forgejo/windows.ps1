# Builds NetDraw for Windows on the author's own PC: the installer, the zip and the portable program.
npm ci --no-audit --no-fund
node tools/test-model.mjs
npx electron-builder --win nsis zip portable --x64 --publish never
New-Item -ItemType Directory out | Out-Null
Copy-Item dist/*.exe, dist/*.zip out/
