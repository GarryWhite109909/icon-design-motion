#!/usr/bin/env node
// shoot.mjs — 无头 Chrome / Edge 截图与交互驱动（CDP，零第三方依赖）。
//
// 用法: node shoot.mjs <config.json>
// 需要 Node 22+（用到全局 WebSocket）。
//
// config:
//   url        页面地址（http(s) 或 file://）；与 file 二选一
//   file       相对配置文件所在目录的本地 HTML 路径，等价于 file:// 绝对地址
//   query      追加到地址上的查询串，例如 "freeze=1&big=1"
//   shot       相对配置文件所在目录解析，所以配置可以跟着项目走
//   width/height/dpr  视口与像素比（默认 1440x900@1）
//   wait       页面 load 后再等多少毫秒（默认 800）
//   mobile     true 时开启触摸与移动端 UA 尺寸
//   fullPage   true 时截整页（配合 maxHeight 上限）
//   args       传给浏览器的额外参数，例如 ["--use-fake-ui-for-media-stream"]
//   browser    浏览器可执行文件绝对路径（默认自动探测）
//   strict     默认 true：出现控制台报错时退出码为 1
//   steps      [ { eval, log, mouse:[x,y], click:[x,y], clickSel, mouseSel, key, wait, shot } ]
//
// 退出码: 0 = 正常；1 = 失败或（strict 时）有控制台报错；2 = 配置或浏览器问题

import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync, readFileSync, mkdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const cfgPath = process.argv[2];
if (!cfgPath) { console.error('usage: node shoot.mjs <config.json>'); process.exit(2); }

let cfg;
try { cfg = JSON.parse(readFileSync(cfgPath, 'utf8')); }
catch (err) { console.error('bad config: ' + err.message); process.exit(2); }

const cfgDir = dirname(resolve(cfgPath));
let url = cfg.url || null;
if (!url && cfg.file) {
  const local = resolve(cfgDir, cfg.file);
  if (!existsSync(local)) { console.error('file not found: ' + local); process.exit(2); }
  url = pathToFileURL(local).href;
}
if (!url) { console.error('config needs "url" or "file"'); process.exit(2); }
if (cfg.query) url += (url.indexOf('?') === -1 ? '?' : '&') + cfg.query;

const width = cfg.width || 1440, height = cfg.height || 900, dpr = cfg.dpr || 1;
const port = 9300 + Math.floor(Math.random() * 600);
const profile = mkdtempSync(join(tmpdir(), 'shoot-'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function findBrowser(explicit) {
  if (explicit) return explicit;
  const list = [];
  if (process.platform === 'win32') {
    const pf = process.env.PROGRAMFILES || 'C:/Program Files';
    const pf86 = process.env['PROGRAMFILES(X86)'] || 'C:/Program Files (x86)';
    const local = process.env.LOCALAPPDATA || '';
    list.push(join(pf86, 'Microsoft/Edge/Application/msedge.exe'));
    list.push(join(pf, 'Microsoft/Edge/Application/msedge.exe'));
    list.push(join(pf, 'Google/Chrome/Application/chrome.exe'));
    list.push(join(pf86, 'Google/Chrome/Application/chrome.exe'));
    if (local) list.push(join(local, 'Google/Chrome/Application/chrome.exe'));
  } else if (process.platform === 'darwin') {
    list.push('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
    list.push('/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge');
    list.push('/Applications/Chromium.app/Contents/MacOS/Chromium');
  } else {
    list.push('/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge');
  }
  for (const p of list) if (existsSync(p)) return p;
  const finder = process.platform === 'win32' ? 'where' : 'which';
  for (const name of ['google-chrome', 'chromium', 'microsoft-edge', 'chrome']) {
    try {
      const r = spawnSync(finder, [name], { encoding: 'utf8' });
      if (r.status === 0 && r.stdout) {
        const first = r.stdout.split(/\r?\n/)[0].trim();
        if (first) return first;
      }
    } catch (err) { /* 继续找下一个 */ }
  }
  return null;
}

const browser = findBrowser(cfg.browser);
if (!browser) { console.error('no Chrome/Edge found; set "browser" in the config'); process.exit(2); }

const edge = spawn(browser, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
  '--no-default-browser-check', '--remote-debugging-port=' + port,
  '--remote-allow-origins=*', '--user-data-dir=' + profile,
  '--window-size=' + width + ',' + height, ...(cfg.args || []), 'about:blank',
], { stdio: 'ignore' });

async function findPage() {
  for (let i = 0; i < 80; i++) {
    try {
      const res = await fetch('http://127.0.0.1:' + port + '/json/list');
      const page = (await res.json()).find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch (err) { /* 还没起来 */ }
    await sleep(250);
  }
  throw new Error('devtools endpoint not reachable');
}

let wsId = 0;
const pending = new Map();
const waiters = new Map();
let exitCode = 0;

try {
  const ws = new WebSocket(await findPage());
  await new Promise((r) => ws.addEventListener('open', r));
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej, method } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) rej(new Error(method + ': ' + msg.error.message)); else res(msg.result);
    } else if (msg.method && waiters.has(msg.method)) {
      const res = waiters.get(msg.method); waiters.delete(msg.method); res(msg.params);
    }
  });
  const send = (method, params = {}) => {
    const id = ++wsId;
    ws.send(JSON.stringify({ id, method, params }));
    return new Promise((res, rej) => pending.set(id, { res, rej, method }));
  };

  const consoleErrors = [];
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.method === 'Runtime.exceptionThrown') {
      consoleErrors.push(msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text);
    }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      consoleErrors.push(msg.params.args.map((a) => a.value ?? a.description).join(' '));
    }
  });

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile: !!cfg.mobile });
  if (cfg.mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });

  const loaded = new Promise((res) => waiters.set('Page.loadEventFired', res));
  await send('Page.navigate', { url: url });
  await loaded;
  await sleep(cfg.wait ?? 800);

  const shoot = async (file) => {
    mkdirSync(dirname(file), { recursive: true });
    let clip;
    if (cfg.fullPage) {
      const m = await send('Page.getLayoutMetrics');
      const h = Math.ceil(m.cssContentSize?.height || height);
      clip = { x: 0, y: 0, width, height: Math.min(h, cfg.maxHeight || 6000), scale: 1 };
    } else clip = { x: 0, y: 0, width, height, scale: 1 };
    const shot = await send('Page.captureScreenshot', { format: 'png', clip, captureBeyondViewport: !!cfg.fullPage });
    writeFileSync(file, Buffer.from(shot.data, 'base64'));
    console.log('shot ' + file + ' ' + clip.width + 'x' + clip.height + ' @' + dpr + 'x');
  };

  for (const step of cfg.steps || []) {
    if (step.eval) {
      const r = await send('Runtime.evaluate', { expression: step.eval, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) {
        console.log('EVAL ERROR: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
        if (cfg.strict !== false) exitCode = 1;
      } else if (step.log) console.log('eval -> ' + JSON.stringify(r.result.value));
    }
    if (step.mouse) {
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: step.mouse[0], y: step.mouse[1], pointerType: 'mouse' });
    }
    if (step.click) {
      const [x, y] = step.click;
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, pointerType: 'mouse' });
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1, pointerType: 'mouse' });
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1, pointerType: 'mouse' });
    }
    if (step.key) {
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key: step.key, code: step.code || step.key, windowsVirtualKeyCode: step.vk || 0 });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key: step.key, code: step.code || step.key, windowsVirtualKeyCode: step.vk || 0 });
    }
    if (step.clickSel || step.mouseSel) {
      const sel = step.clickSel || step.mouseSel;
      const rr = await send('Runtime.evaluate', {
        expression: '(function(){var e=document.querySelector(' + JSON.stringify(sel) + ');if(!e)return null;var r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};})()',
        returnByValue: true,
      });
      const b = rr.result.value;
      if (!b || !b.w) console.log('MISS ' + sel);
      else {
        const cx = Math.round(b.x + b.w / 2), cy = Math.round(b.y + b.h / 2);
        await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cx, y: cy, pointerType: 'mouse' });
        if (step.clickSel) {
          await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: cx, y: cy, button: 'left', clickCount: 1, pointerType: 'mouse' });
          await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: cx, y: cy, button: 'left', clickCount: 1, pointerType: 'mouse' });
        }
      }
    }
    if (step.wait) await sleep(step.wait);
    if (step.shot) await shoot(resolve(cfgDir, step.shot));
  }

  if (consoleErrors.length) {
    console.log('CONSOLE ERRORS:\n' + consoleErrors.join('\n'));
    if (cfg.strict !== false) exitCode = 1;
  } else {
    console.log('no console errors');
  }
  ws.close();
} catch (err) {
  console.error('FAILED ' + err.message);
  exitCode = 1;
} finally {
  edge.kill();
  await sleep(300);
  try { rmSync(profile, { recursive: true, force: true }); } catch (err) { /* 忽略 */ }
  process.exit(exitCode);
}
