#!/usr/bin/env node
// build-specimen.mjs — 从 canonical 图标模块 + 动效 CSS 生成图标总览页。
//
// 用法: node build-specimen.mjs --icons <icons.js> --css <icons.css> --out <icons.html>
//        [--tokens <tokens.css>] [--global ICONSET] [--title <标题>] [--vars "<CSS 变量声明>"]
//
// 页面能力：全部播放一次 / 冻结在动画中段 / 放大到 48px / 深色背景 / ?size=32 指定显示尺寸。
// URL 参数：?freeze=1&big=1&dark=1&size=24（截图验证用，见 references/verification.md）。
// 零第三方依赖，只用 Node.js 内置模块。

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { resolve, dirname, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import vm from 'node:vm';

const argv = process.argv.slice(2);
function opt(name, def) {
  const i = argv.indexOf('--' + name);
  if (i === -1) return def;
  const v = argv[i + 1];
  return v === undefined || v.indexOf('--') === 0 ? true : v;
}

const iconsPath = opt('icons', null);
const cssPath = opt('css', null);
const outPath = opt('out', null);
const tokensPath = opt('tokens', null);
const globalName = String(opt('global', 'ICONSET'));
const title = String(opt('title', '图标总览'));
const varsExtra = opt('vars', '');

if (!iconsPath || !cssPath || !outPath) {
  console.error('usage: node build-specimen.mjs --icons <icons.js> --css <icons.css> --out <icons.html> [--tokens <tokens.css>] [--global ICONSET] [--title <t>] [--vars "<css>"]');
  process.exit(2);
}

async function loadApi(p) {
  const abs = resolve(p);
  if (!existsSync(abs)) throw new Error('file not found: ' + abs);
  const code = readFileSync(abs, 'utf8');
  if (abs.endsWith('.json')) return JSON.parse(code);
  const sandbox = { window: {}, console: console };
  vm.createContext(sandbox);
  try {
    vm.runInContext(code, sandbox, { filename: abs });
  } catch (err) {
    const mod = await import(pathToFileURL(abs).href);
    return mod.default || mod;
  }
  const api = sandbox[globalName] || (sandbox.window && sandbox.window[globalName]);
  if (!api) throw new Error('global "' + globalName + '" not found in ' + abs + ' (use --global <NAME>)');
  return api;
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function keyframes(css) {
  const out = [];
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const re = /@keyframes\s+([A-Za-z0-9_-]+)\s*\{/g;
  let m;
  while ((m = re.exec(clean))) {
    let depth = 1, i = re.lastIndex;
    const start = i;
    while (i < clean.length && depth > 0) {
      if (clean[i] === '{') depth++;
      else if (clean[i] === '}') depth--;
      i++;
    }
    out.push({ name: m[1], body: clean.slice(start, i - 1) });
  }
  return out;
}

let api;
try {
  api = await loadApi(iconsPath);
} catch (err) {
  console.error('[FAIL] ' + err.message);
  process.exit(2);
}
if (!existsSync(resolve(cssPath))) { console.error('[FAIL] css not found: ' + resolve(cssPath)); process.exit(2); }

const css = readFileSync(resolve(cssPath), 'utf8');
const spec = api.spec || {};
const grid = Number(spec.grid) || 24;
const CLS = spec.classes || { line: 'o', fill: 'f', accent: 'v', accentLine: 'vs', draw: 'd' };
const PARTS = spec.parts || ['p1', 'p2', 'p3', 'p4'];
const raw = api.raw || {};
const names = Object.keys(raw);
const groups = api.groups && Object.keys(api.groups).length ? api.groups : { icons: names };
const meta = api.meta || {};
const kfs = keyframes(css);

const svgOf = typeof api.svg === 'function'
  ? function (n) { return api.svg(n); }
  : function (n) {
      return '<svg class="ic ic-' + n + '" viewBox="0 0 ' + grid + ' ' + grid + '" aria-hidden="true" focusable="false">' + (raw[n] || '') + '</svg>';
    };

const P0 = PARTS[0];
function demoFor(body) {
  if (/stroke-dashoffset/.test(body)) return '<path class="' + CLS.line + ' ' + CLS.draw + ' ' + P0 + '" pathLength="1" d="M4 12h16"/>';
  if (/opacity/.test(body) && /scale/.test(body)) return '<circle class="' + CLS.line + ' ' + P0 + '" cx="12" cy="12" r="4"/>';
  if (/rotate/.test(body)) return '<rect class="' + CLS.line + ' ' + P0 + '" x="9" y="4" width="6" height="16" rx="2"/>';
  if (/scaleX|scaleY/.test(body)) return '<rect class="' + CLS.line + ' ' + P0 + '" x="6" y="5" width="12" height="14" rx="2"/>';
  if (/scale\(/.test(body)) return '<circle class="' + CLS.accent + ' ' + P0 + '" cx="12" cy="12" r="4"/>';
  if (/translate/.test(body)) return '<path class="' + CLS.line + ' ' + P0 + '" d="M6 9l6 6 6-6"/>';
  if (/opacity/.test(body)) return '<circle class="' + CLS.accent + ' ' + P0 + '" cx="12" cy="12" r="4"/>';
  return '<rect class="' + CLS.line + ' ' + P0 + '" x="6" y="6" width="12" height="12" rx="3"/>';
}

function cell(n) {
  const m = meta[n] || {};
  return '<div class="cell" data-key="' + esc(n) + '">' + svgOf(n) +
    '<span><strong>' + esc(m.label || n) + '</strong><small>' + esc(n) + '</small>' +
    (m.story ? '<em>' + esc(m.story) + '</em>' : '') + '</span></div>';
}

let groupsHtml = '';
let iconCount = 0;
Object.keys(groups).forEach(function (g) {
  const list = (groups[g] || []).filter(function (n) { return raw[n]; });
  if (!list.length) return;
  iconCount += list.length;
  const label = (spec.groupLabels && spec.groupLabels[g]) || g;
  groupsHtml += '<h2>' + esc(label) + ' · ' + list.length + '</h2>\n<div class="grid">' + list.map(cell).join('') + '</div>\n';
});

const atomsHtml = kfs.map(function (k) {
  return '<div class="atom" data-atom="' + esc(k.name) + '"><svg class="ic" viewBox="0 0 ' + grid + ' ' + grid + '" aria-hidden="true">' +
    demoFor(k.body) + '</svg><span><strong>' + esc(k.name.replace(/^ic-/, '')) + '</strong><small>' + esc(k.name) + '</small></span></div>';
}).join('');

const specRows = [
  ['网格 / live area', grid + ' / pad ' + (spec.pad === undefined ? 2 : spec.pad)],
  ['线宽', spec.stroke === undefined ? '—' : spec.stroke],
  ['端点 / 转角', (spec.cap || 'round') + ' / ' + (spec.join || 'round')],
  ['圆角上限', spec.radius === undefined ? '—' : spec.radius],
  ['色彩槽位', Object.keys(CLS).map(function (k) { return k + '=' + CLS[k]; }).join('  ')],
  ['可动部件', PARTS.join(' ')],
  ['节拍', (spec.beats || [0, 80, 320]).join(' / ') + ' ms'],
  ['细节密度', '≤ ' + (spec.detail || 6) + ' 个元素'],
  ['命名', spec.naming || 'kebab-case']
];
const specHtml = specRows.map(function (r) {
  return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>';
}).join('');

const lede = grid + ' 网格 · ' + (spec.stroke === undefined ? '线宽未声明' : spec.stroke + ' 线宽') + ' · ' +
  (spec.cap || 'round') + ' / ' + (spec.join || 'round') +
  '。每个图标 = 主体轮廓 + 1–4 个可动部件；动效按节拍播放，一次性、不循环、回到原位。';

const fallbackVars = ':root{--icon-accent:#0E8F7E;--t1:120ms;--t2:200ms;--t3:320ms;--t4:480ms;' +
  '--ease-pluck:cubic-bezier(.2,1.4,.4,1);--ease-decay:cubic-bezier(.2,.8,.2,1);--ease-wave:cubic-bezier(.4,0,.2,1);}';

const hasPlay = /\.play\b/.test(css);
let triggerCss = '';
if (!hasPlay) {
  const def = kfs.length ? kfs[0].name : 'ic-pop';
  PARTS.forEach(function (p, i) {
    triggerCss += '.cell .ic .' + p + ', .atom .ic .' + p +
      ' { animation: var(--an' + (i + 1) + ', ' + def + ') var(--du' + (i + 1) + ', 320ms) var(--ea' + (i + 1) +
      ', ease-out) var(--dl' + (i + 1) + ', ' + (i * 80) + 'ms) both; }\n';
  });
}
const freezeCss = PARTS.map(function (p) { return '.freeze .ic .' + p; }).join(', ') +
  ' { animation-delay: -150ms !important; animation-play-state: paused !important; }';

const chromeCss = [
  '*,*::before,*::after{box-sizing:border-box}',
  ':root{--pg-paper:#fbfaf8;--pg-card:#fff;--pg-ink:#1b1b1f;--pg-ink2:#55555f;--pg-ink3:#8a8a94;--pg-line:#e6e3dd}',
  'html[data-theme="dark"]{--pg-paper:#14151a;--pg-card:#1c1e25;--pg-ink:#f2f2f5;--pg-ink2:#b9b9c2;--pg-ink3:#7d7d88;--pg-line:#2b2d36}',
  'body{margin:0;padding:40px 32px 72px;font:14px/1.6 system-ui,-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;color:var(--pg-ink);background:var(--pg-paper)}',
  '.wrap{max-width:1080px;margin:0 auto}',
  'h1{margin:0 0 6px;font-size:28px;letter-spacing:.02em}',
  'h2{margin:40px 0 12px;font-size:16px;font-weight:600}',
  '.lede{margin:0 0 20px;max-width:720px;color:var(--pg-ink2)}',
  '.ctl{display:flex;flex-wrap:wrap;align-items:center;gap:16px;padding:12px 16px;border:1px solid var(--pg-line);border-radius:14px;background:var(--pg-card)}',
  '.ctl button{height:32px;padding:0 14px;border:0;border-radius:16px;background:var(--pg-ink);color:var(--pg-paper);font:inherit;font-size:13px;cursor:pointer}',
  '.ctl label{display:inline-flex;align-items:center;gap:6px;font-size:13px;color:var(--pg-ink2);cursor:pointer}',
  '.spec{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px;margin:0}',
  '.spec div{padding:10px 12px;border:1px solid var(--pg-line);border-radius:12px;background:var(--pg-card)}',
  '.spec dt{font-size:11px;color:var(--pg-ink3)}',
  '.spec dd{margin:2px 0 0;font-size:13px}',
  '.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}',
  '.cell{display:flex;align-items:center;gap:12px;padding:14px;border:1px solid var(--pg-line);border-radius:14px;background:var(--pg-card);cursor:default}',
  '.cell:hover{border-color:var(--pg-ink3)}',
  '.cell .ic{width:var(--cell-size,24px);height:var(--cell-size,24px)}',
  '.atom .ic{width:var(--atom-size,32px);height:var(--atom-size,32px)}',
  '.cell strong{display:block;font-size:14px;font-weight:600}',
  '.cell small{display:block;font-family:ui-monospace,Consolas,monospace;font-size:11px;color:var(--pg-ink3)}',
  '.cell em{display:block;margin-top:2px;font-style:normal;font-size:12px;line-height:1.5;color:var(--pg-ink2)}',
  '.atoms{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}',
  '.atom{display:flex;align-items:center;gap:10px;padding:12px;border:1px solid var(--pg-line);border-radius:12px;background:var(--pg-card);cursor:default}',
  '.atom strong{display:block;font-size:13px}',
  '.atom small{font-family:ui-monospace,Consolas,monospace;font-size:11px;color:var(--pg-ink3)}',
  '.note{margin:14px 0 0;font-size:12px;color:var(--pg-ink3)}',
  '@media (max-width:640px){body{padding:24px 16px 48px}}'
].join('\n');

const pageJs = [
  '(function(){',
  '  var wrap=document.getElementById("wrap");',
  '  var freeze=document.getElementById("freeze"),big=document.getElementById("big"),dark=document.getElementById("dark");',
  '  var cells=Array.prototype.slice.call(document.querySelectorAll(".cell,.atom"));',
  '  var timers=new WeakMap();',
  '  var q=new URLSearchParams(location.search);',
  '  var baseSize=q.get("size")?parseInt(q.get("size"),10):24;',
  '  function setSize(px){wrap.style.setProperty("--cell-size",px+"px");}',
  '  setSize(baseSize);',
  '  function play(el,delay){',
  '    setTimeout(function(){',
  '      el.classList.remove("play");',
  '      void el.offsetWidth;',
  '      el.classList.add("play");',
  '      clearTimeout(timers.get(el));',
  '      timers.set(el,setTimeout(function(){el.classList.remove("play");},900));',
  '    },delay||0);',
  '  }',
  '  cells.forEach(function(el){el.addEventListener("pointerenter",function(){if(!freeze.checked)play(el);});});',
  '  freeze.addEventListener("change",function(){wrap.classList.toggle("freeze",freeze.checked);cells.forEach(function(el){el.classList.toggle("play",freeze.checked);});});',
  '  big.addEventListener("change",function(){setSize(big.checked?48:baseSize);});',
  '  dark.addEventListener("change",function(){document.documentElement.setAttribute("data-theme",dark.checked?"dark":"light");});',
  '  document.getElementById("playAll").addEventListener("click",function(){',
  '    freeze.checked=false;wrap.classList.remove("freeze");',
  '    cells.forEach(function(el,i){play(el,i*40);});',
  '  });',
  '  if(q.get("freeze")==="1"){freeze.checked=true;wrap.classList.add("freeze");cells.forEach(function(el){el.classList.add("play");});}',
  '  if(q.get("big")==="1"){big.checked=true;setSize(48);}',
  '  if(q.get("dark")==="1"){dark.checked=true;document.documentElement.setAttribute("data-theme","dark");}',
  '})();'
].join('\n');

const outAbs = resolve(outPath);
const outDir = dirname(outAbs);
function href(p) { return relative(outDir, resolve(p)).split('\\').join('/'); }

const html = '<!doctype html>\n<html lang="zh-CN" data-theme="light">\n<head>\n<meta charset="utf-8">\n' +
  '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
  '<title>' + esc(title) + '</title>\n' +
  '<style>' + fallbackVars + (varsExtra ? '\n' + varsExtra : '') + '</style>\n' +
  (tokensPath ? '<link rel="stylesheet" href="' + esc(href(tokensPath)) + '">\n' : '') +
  '<link rel="stylesheet" href="' + esc(href(cssPath)) + '">\n' +
  '<style>\n' + chromeCss + '\n</style>\n' +
  '<style>\n' + triggerCss + freezeCss + '\n</style>\n' +
  '</head>\n<body>\n<div class="wrap" id="wrap">\n' +
  '<h1>' + esc(title) + '</h1>\n' +
  '<p class="lede">' + esc(lede) + '</p>\n' +
  '<div class="ctl">\n' +
  '  <button id="playAll" type="button">全部播放一次</button>\n' +
  '  <label><input type="checkbox" id="freeze"> 冻结在动画中段</label>\n' +
  '  <label><input type="checkbox" id="big"> 放大到 48px</label>\n' +
  '  <label><input type="checkbox" id="dark"> 深色背景</label>\n' +
  '</div>\n' +
  '<h2>规格</h2>\n<dl class="spec">' + specHtml + '</dl>\n' +
  groupsHtml +
  '<h2>动效原子 · ' + kfs.length + '</h2>\n<div class="atoms">' + atomsHtml + '</div>\n' +
  '<p class="note">原子可以叠加：每个图标用 --anN 给部件指定原子，--dlN / --duN / --eaN 指定延迟、时长、缓动。冻结中段用于静态检查动效是否真的在动、有没有出界。</p>\n' +
  '</div>\n<script>\n' + pageJs + '\n</script>\n</body>\n</html>\n';

mkdirSync(outDir, { recursive: true });
writeFileSync(outAbs, html, 'utf8');

console.log('wrote ' + outAbs);
console.log('  图标 ' + iconCount + ' 个，分组 ' + Object.keys(groups).length + ' 个，原子 ' + kfs.length + ' 个');
if (!hasPlay) console.log('  note: 图标 CSS 里没有 .play 触发器，已注入 .cell / .atom 的兜底触发规则');
if (!tokensPath) console.log('  note: 没有 --tokens，已用内置兜底变量（--icon-accent / --t1..--t4 / --ease-*）');
