// UI screenshots of the real app in both themes (main window, dialogs, menus, presentation mode, smallest window).
// usage: xvfb-run -a node tools/theme-shots.mjs <outDir> [file.netdraw]
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { _electron as electron } from 'playwright-core';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const [outDir, fileArg] = process.argv.slice(2);
const file = fileArg || path.join(ROOT, 'src/templates/03-zero-trust-access.netdraw');
fs.mkdirSync(outDir, { recursive: true });
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'nd-theme-'));
const app = await electron.launch({ executablePath: path.join(ROOT, 'node_modules/electron/dist/electron'), args: [ROOT, '--no-sandbox', '--disable-gpu', `--user-data-dir=${ud}`, file], env });
const win = await app.firstWindow();
await win.waitForSelector('#page svg');
const shot = async (name) => { await win.waitForTimeout(350); await win.screenshot({ path: path.join(outDir, `${name}.png`) }); console.log(name); };
const closeModal = () => win.evaluate(() => document.querySelector('.modal-wrap')?.remove());

for (const theme of ['light', 'dark']) {
  await win.setViewportSize({ width: 1280, height: 800 });
  await win.evaluate((t) => { window.app.command(`theme:${t}`); window.app.editor.fit(); }, theme);
  const node = await win.evaluate(() => window.app.doc.items.find((i) => i.type === 'node')?.id);
  if (node) await win.evaluate((id) => window.app.editor.setSelection([id]), node);
  const other = await win.evaluate(() => {
    const n = window.app.doc.items.filter((i) => i.type === 'node')[3];
    return n && window.app.editor.toScreen(n.x, n.y);
  });
  if (other) await win.mouse.move(other.x, other.y);
  await shot(`${theme}-1-editor`);
  await win.mouse.move(5, 400);
  const conn = await win.evaluate(() => window.app.doc.items.find((i) => i.type === 'connector' && i.label)?.id
    || window.app.doc.items.find((i) => i.type === 'connector')?.id);
  if (conn) {
    // 1:1 zoom on the selected line: handles, attached ends, label handle, grid dots, a smart guide and hover ports
    await win.evaluate((id) => {
      const ed = window.app.editor; const r = ed.vp.getBoundingClientRect();
      ed.setSelection([id]); const b = ed.bbox(id);
      ed.zoom = 1; ed.panX = r.width / 2 - (b.x + b.w / 2); ed.panY = r.height / 2 - (b.y + b.h / 2); ed.layout();
      ed.showGrid = true; ed.guides = [{ x: b.x + b.w / 2 }];
      const it = window.app.doc.items.find((i) => i.id === id);
      const n = window.app.doc.items.find((i) => i.id === it.to) || window.app.doc.items.find((i) => i.type === 'node');
      ed.hover = n; ed.drawOverlay();
    }, conn);
    await shot(`${theme}-2-connector-selected`);
    await win.evaluate(() => { const ed = window.app.editor; ed.showGrid = false; ed.guides = []; ed.hover = null; ed.fit(); });
  }
  await win.evaluate(() => window.app.editor.setSelection([]));
  await win.click('[data-cmd="export"]');
  await shot(`${theme}-3-export-menu`);
  await win.keyboard.press('Escape');
  await win.evaluate(() => { document.querySelectorAll('.menu').forEach((m) => { m.hidden = true; }); });
  win.evaluate(() => window.app.command('new')).catch(() => {});
  await win.waitForSelector('.modal');
  await shot(`${theme}-4-new-dialog`);
  await closeModal();
  win.evaluate(() => window.app.command('about')).catch(() => {});
  await win.waitForTimeout(300);
  await shot(`${theme}-5-about`);
  await closeModal();
  win.evaluate(() => window.app.command('shortcuts')).catch(() => {});
  await win.waitForSelector('.modal');
  await shot(`${theme}-6-shortcuts`);
  await closeModal();
  await win.evaluate(() => window.app.command('present'));
  await win.mouse.move(640, 700);
  await shot(`${theme}-7-present`);
  await win.evaluate(() => window.app.command('present'));
  await win.setViewportSize({ width: 1000, height: 640 });
  await win.evaluate(() => window.app.editor.fit());
  await shot(`${theme}-8-min-window`);
}
await app.close();
fs.rmSync(ud, { recursive: true, force: true });
