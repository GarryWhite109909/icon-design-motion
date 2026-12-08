#!/usr/bin/env node
// lint-icons.mjs — 校验一套图标（canonical 模块）的几何、一致性与动效声明。
//
// 用法: node lint-icons.mjs --icons <icons.js> [--css <icons.css>] [--global ICONSET] [--strict] [--json]
// 退出码: 0 = 没有 FAIL；1 = 有 FAIL（--strict 时 WARN 也算）；2 = 用法或加载错误
//
// 校验项
//   结构  名字 kebab-case；groups / meta 与 raw 对齐；label 不重复
//   图形  元素类型白名单；禁止内联 fill / stroke / stroke-width / style / transform；必须带 class；
//         部件编号连续；多元素共用同一编号会提示确认是否同一部件；描线类必须配 pathLength="1" 且只用在 path 上；
//         细节密度；包围盒不越画布 / live area（刻意出血要登记 spec.bleed）
//   动效  触发规则存在；reduced-motion 存在；transform-box；infinite；keyframes 只动
//         transform / opacity / stroke-dashoffset；原子引用存在；声明的部件与图标一致；线宽种类
//
// 包围盒按曲线采样（每段 8 点）与圆弧参数化采样（每段 12 点）估算，精度约 0.05px。
// 包围盒按路径中心线计算，不含线宽：线宽贴近画布边缘时仍可能有视觉出血。
// 零第三方依赖，只用 Node.js 内置模块。

import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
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
const globalName = String(opt('global', 'ICONSET'));
const strict = opt('strict', false) === true;
const asJson = opt('json', false) === true;

if (!iconsPath) {
  console.error('usage: node lint-icons.mjs --icons <icons.js> [--css <icons.css>] [--global ICONSET] [--strict] [--json]');
  process.exit(2);
}

const issues = [];
function add(level, icon, msg) { issues.push({ level: level, icon: icon, msg: msg }); }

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
    const mod = await import(pathToFileURL(abs).href);   // ESM 兜底
    return mod.default || mod;
  }
  const api = sandbox[globalName] || (sandbox.window && sandbox.window[globalName]);
  if (!api) throw new Error('global "' + globalName + '" not found in ' + abs + ' (use --global <NAME>)');
  return api;
}

/* ---------- 几何 ---------- */

function num(attrs, k, def) {
  const v = attrs[k];
  if (v === undefined) return def;
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : NaN;
}

function pathPoints(d) {
  const tokens = String(d).match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g);
  if (!tokens) return null;
  const pts = [];
  let bad = false;
  let i = 0, cmd = null, x = 0, y = 0, sx = 0, sy = 0, px = 0, py = 0;
  const next = function () { return parseFloat(tokens[i++]); };
  const isCmd = function (t) { return /^[a-zA-Z]$/.test(t); };
  const push = function (a, b) {
    if (!Number.isFinite(a) || !Number.isFinite(b)) { bad = true; return; }
    pts.push([a, b]);
  };
  const cubic = function (x1, y1, x2, y2, x3, y3) {
    for (let k = 1; k <= 8; k++) {
      const t = k / 8, u = 1 - t;
      push(u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
           u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3);
    }
  };
  const quad = function (x1, y1, x2, y2) {
    for (let k = 1; k <= 8; k++) {
      const t = k / 8, u = 1 - t;
      push(u * u * x + 2 * u * t * x1 + t * t * x2, u * u * y + 2 * u * t * y1 + t * t * y2);
    }
  };
  const arc = function (rx, ry, rot, fa, fs, x2, y2) {
    if (rx === 0 || ry === 0) { push(x2, y2); return; }
    rx = Math.abs(rx); ry = Math.abs(ry);
    const phi = rot * Math.PI / 180, cs = Math.cos(phi), sn = Math.sin(phi);
    const dx = (x - x2) / 2, dy = (y - y2) / 2;
    const x1p = cs * dx + sn * dy, y1p = -sn * dx + cs * dy;
    const lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
    if (lam > 1) { const s = Math.sqrt(lam); rx *= s; ry *= s; }
    const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
    const n2 = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
    let c = den === 0 ? 0 : Math.sqrt(Math.max(0, n2 / den));
    if (fa === fs) c = -c;
    const cxp = c * rx * y1p / ry, cyp = -c * ry * x1p / rx;
    const cx = cs * cxp - sn * cyp + (x + x2) / 2, cy = sn * cxp + cs * cyp + (y + y2) / 2;
    const th1 = Math.atan2((y1p - cyp) / ry, (x1p - cxp) / rx);
    let dth = Math.atan2((-y1p - cyp) / ry, (-x1p - cxp) / rx) - th1;
    if (fs === 0 && dth > 0) dth -= 2 * Math.PI;
    else if (fs === 1 && dth < 0) dth += 2 * Math.PI;
    for (let k = 1; k <= 12; k++) {
      const th = th1 + dth * (k / 12);
      push(cx + rx * Math.cos(th) * cs - ry * Math.sin(th) * sn,
           cy + rx * Math.cos(th) * sn + ry * Math.sin(th) * cs);
    }
  };

  while (i < tokens.length && !bad) {
    if (isCmd(tokens[i])) cmd = tokens[i++];
    else if (cmd === null) return null;
    const rel = cmd !== cmd.toUpperCase();
    const C = cmd.toUpperCase();
    const ox = rel ? x : 0, oy = rel ? y : 0;
    if (C === 'M') {
      const nx = next() + ox, ny = next() + oy;
      push(nx, ny); x = nx; y = ny; sx = x; sy = y; px = x; py = y;
      cmd = rel ? 'l' : 'L';
    } else if (C === 'L' || C === 'T') {
      const nx = next() + ox, ny = next() + oy;
      push(nx, ny); x = nx; y = ny; px = x; py = y;
    } else if (C === 'H') {
      const nx = next() + ox; push(nx, y); x = nx; px = x; py = y;
    } else if (C === 'V') {
      const ny = next() + oy; push(x, ny); y = ny; px = x; py = y;
    } else if (C === 'C') {
      const x1 = next() + ox, y1 = next() + oy, x2 = next() + ox, y2 = next() + oy, x3 = next() + ox, y3 = next() + oy;
      cubic(x1, y1, x2, y2, x3, y3); px = x2; py = y2; x = x3; y = y3;
    } else if (C === 'S') {
      const x1 = 2 * x - px, y1 = 2 * y - py;
      const x2 = next() + ox, y2 = next() + oy, x3 = next() + ox, y3 = next() + oy;
      cubic(x1, y1, x2, y2, x3, y3); px = x2; py = y2; x = x3; y = y3;
    } else if (C === 'Q') {
      const x1 = next() + ox, y1 = next() + oy, x2 = next() + ox, y2 = next() + oy;
      quad(x1, y1, x2, y2); px = x1; py = y1; x = x2; y = y2;
    } else if (C === 'A') {
      const rx = next(), ry = next(), rot = next(), fa = next(), fs = next();
      const nx = next() + ox, ny = next() + oy;
      arc(rx, ry, rot, fa, fs, nx, ny); x = nx; y = ny; px = x; py = y;
    } else if (C === 'Z') {
      x = sx; y = sy; px = x; py = y;
    } else return null;
  }
  return bad || !pts.length ? null : pts;
}

function boxOf(points) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of points) {
    if (p[0] < x0) x0 = p[0];
    if (p[0] > x1) x1 = p[0];
    if (p[1] < y0) y0 = p[1];
    if (p[1] > y1) y1 = p[1];
  }
  return [x0, y0, x1, y1];
}

// 返回点数组；undefined = 该元素不参与几何（g）；null = 解析失败
function elemPoints(tag, attrs) {
  if (tag === 'g') return undefined;
  if (tag === 'path') return attrs.d ? pathPoints(attrs.d) : null;
  if (tag === 'rect') {
    const x = num(attrs, 'x', 0), y = num(attrs, 'y', 0), w = num(attrs, 'width', NaN), h = num(attrs, 'height', NaN);
    return [[x, y], [x + w, y + h]];
  }
  if (tag === 'circle') {
    const cx = num(attrs, 'cx', 0), cy = num(attrs, 'cy', 0), r = num(attrs, 'r', NaN);
    return [[cx - r, cy - r], [cx + r, cy + r]];
  }
  if (tag === 'ellipse') {
    const cx = num(attrs, 'cx', 0), cy = num(attrs, 'cy', 0), rx = num(attrs, 'rx', NaN), ry = num(attrs, 'ry', NaN);
    return [[cx - rx, cy - ry], [cx + rx, cy + ry]];
  }
  if (tag === 'line') {
    return [[num(attrs, 'x1', NaN), num(attrs, 'y1', NaN)], [num(attrs, 'x2', NaN), num(attrs, 'y2', NaN)]];
  }
  if (tag === 'polyline' || tag === 'polygon') {
    const n = String(attrs.points || '').match(/[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g) || [];
    const pts = [];
    for (let k = 0; k + 1 < n.length; k += 2) pts.push([parseFloat(n[k]), parseFloat(n[k + 1])]);
    return pts.length ? pts : null;
  }
  return null;
}

function parseTags(markup) {
  const out = [];
  const re = /<([a-zA-Z][a-zA-Z0-9]*)\b([^>]*?)(\/?)>/g;
  let m;
  while ((m = re.exec(markup))) {
    const attrs = {};
    const ar = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*"([^"]*)"/g;
    let a;
    while ((a = ar.exec(m[2]))) attrs[a[1]] = a[2];
    out.push({ tag: m[1], attrs: attrs });
  }
  return out;
}

function collectRules(css, media) {
  const out = [];
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  let depth = 0, buf = '', sel = '';
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (ch === '{') {
      if (depth === 0) { sel = buf.trim(); buf = ''; } else buf += ch;
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) { out.push({ sel: sel, body: buf.trim(), media: media || '' }); buf = ''; }
      else buf += ch;
    } else buf += ch;
  }
  for (const r of out.slice()) {
    if (/^@(media|supports|layer|container)/.test(r.sel)) {
      for (const inner of collectRules(r.body, r.sel)) out.push(inner);
    }
  }
  return out;
}

function fmt(n) { return (Math.round(n * 100) / 100).toString(); }

/* ---------- 主流程 ---------- */

let api;
try {
  api = await loadApi(iconsPath);
} catch (err) {
  console.error('[FAIL] ' + err.message);
  process.exit(2);
}

const spec = api.spec || {};
const grid = Number(spec.grid) || 24;
const pad = spec.pad === undefined ? 2 : Number(spec.pad);
const CLS = spec.classes || { line: 'o', fill: 'f', accent: 'v', accentLine: 'vs', draw: 'd' };
const PARTS = spec.parts || ['p1', 'p2', 'p3', 'p4'];
const colorClasses = new Set([CLS.line, CLS.fill, CLS.accent, CLS.accentLine].filter(Boolean));
const allowed = new Set([].concat([...colorClasses], [CLS.draw], PARTS, spec.extraClasses || []).filter(Boolean));
const bleed = new Set(spec.bleed || []);
const maxDetail = Number(spec.detail) || 6;
const ALLOWED_TAGS = new Set(['path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'g']);
const FORBIDDEN_ATTR = new Set(['style', 'fill', 'stroke', 'stroke-width', 'transform']);

const raw = api.raw || {};
const names = Object.keys(raw);
const groups = api.groups || {};
const meta = api.meta || {};

if (!names.length) add('FAIL', null, 'raw 里没有图标');

const grouped = new Set();
Object.keys(groups).forEach(function (g) {
  (groups[g] || []).forEach(function (n) {
    if (!raw[n]) add('FAIL', n, 'groups.' + g + ' 里的图标在 raw 中不存在');
    grouped.add(n);
  });
});
if (Object.keys(groups).length) {
  names.forEach(function (n) { if (!grouped.has(n)) add('WARN', n, '没有出现在任何 group 里'); });
}

const labels = new Map();
names.forEach(function (n) {
  const m = meta[n];
  if (m && m.label) {
    if (labels.has(m.label)) add('WARN', n, 'label 与 ' + labels.get(m.label) + ' 重复：' + m.label);
    else labels.set(m.label, n);
  }
});

names.forEach(function (name) {
  const markup = String(raw[name] || '');
  if (!/^[a-z][a-z0-9-]*$/.test(name)) add('FAIL', name, '名字不是 kebab-case');
  if (/<svg\b/i.test(markup)) add('FAIL', name, 'inner markup 里出现了 <svg>（外层由 svg() 统一给）');
  const text = markup.replace(/<[^>]*>/g, '').trim();
  if (text) add('FAIL', name, '图标里出现了文本内容：' + text.slice(0, 24));
  const tags = parseTags(markup);
  if (!tags.length) { add('FAIL', name, '没有图形元素'); return; }

  const partUse = {};
  const allPts = [];

  tags.forEach(function (el, idx) {
    const where = name + ' #' + (idx + 1) + ' <' + el.tag + '>';
    if (!ALLOWED_TAGS.has(el.tag)) { add('FAIL', name, where + ' 元素类型不允许'); return; }
    const cls = String(el.attrs.class || '').split(/\s+/).filter(Boolean);
    if (!cls.length) add('FAIL', name, where + ' 缺少 class（颜色必须走 class）');
    Object.keys(el.attrs).forEach(function (k) {
      if (FORBIDDEN_ATTR.has(k)) add('FAIL', name, where + ' 出现内联属性 ' + k + '（会破坏 currentColor / 主题 / 动画）');
      if (k === 'id') add('WARN', name, where + ' 用了 id（同页多个图标会冲突）');
    });
    let hasColor = false, hasDraw = false, part = null;
    cls.forEach(function (c) {
      if (!allowed.has(c)) add('WARN', name, where + ' 未知 class "' + c + '"（在 spec.classes / spec.parts / spec.extraClasses 里登记）');
      if (colorClasses.has(c)) hasColor = true;
      if (c === CLS.draw) hasDraw = true;
      if (PARTS.indexOf(c) !== -1) part = c;
    });
    if (cls.length && !hasColor) add('WARN', name, where + ' 没有色彩槽位 class');
    if (part) {
      partUse[part] = (partUse[part] || 0) + 1;
      if (partUse[part] === 2) add('WARN', name, where + ' 与前一个元素共用 ' + part + '（确认它们是同一个部件、一起动；若是两个部件请拆成不同编号）');
    }
    if (hasDraw) {
      if (el.tag !== 'path') add('FAIL', name, where + ' 描线类 ' + CLS.draw + ' 只能用在 <path> 上');
      if (el.attrs.pathLength !== '1') add('FAIL', name, where + ' 描线路径缺少 pathLength="1"');
      if (el.attrs['stroke-dasharray']) add('FAIL', name, where + ' 描线类与 stroke-dasharray 冲突');
    } else if (el.attrs.pathLength !== undefined) {
      add('WARN', name, where + ' 有 pathLength 但没有描线类 ' + CLS.draw);
    }
    const pts = elemPoints(el.tag, el.attrs);
    if (pts === null) add('FAIL', name, where + ' 几何无法解析');
    else if (pts) for (const p of pts) allPts.push(p);
  });

  if (tags.length > maxDetail) add('WARN', name, '元素数 ' + tags.length + ' 超过细节密度上限 ' + maxDetail);

  const used = PARTS.filter(function (p) { return partUse[p]; });
  if (!used.length) {
    add('WARN', name, '没有可动部件（' + PARTS.join(' / ') + '），这个图标不会动');
  } else {
    if (used.length > PARTS.length) add('FAIL', name, '部件数超过 ' + PARTS.length);
    for (let k = 1; k < used.length; k++) {
      if (PARTS.indexOf(used[k]) !== PARTS.indexOf(used[k - 1]) + 1) {
        add('WARN', name, '部件编号不连续：' + used.join(' ') + '（会跳过中间一拍）');
        break;
      }
    }
  }

  if (allPts.length) {
    const box = boxOf(allPts);
    const eps = 0.01;
    if (box[0] < -eps || box[1] < -eps || box[2] > grid + eps || box[3] > grid + eps) {
      add('FAIL', name, '越出画布：bbox [' + box.map(fmt).join(', ') + ']，画布 0..' + grid);
    } else if (!bleed.has(name) && (box[0] < pad - eps || box[1] < pad - eps || box[2] > grid - pad + eps || box[3] > grid - pad + eps)) {
      add('WARN', name, '超出 live area [' + pad + ', ' + (grid - pad) + ']：bbox [' + box.map(fmt).join(', ') + ']（刻意出血请登记 spec.bleed）');
    }
  }
});

if (cssPath) {
  const cssAbs = resolve(cssPath);
  if (!existsSync(cssAbs)) {
    add('FAIL', null, 'css not found: ' + cssAbs);
  } else {
    const css = readFileSync(cssAbs, 'utf8');
    const flat = collectRules(css);
    const kfNames = new Set();
    const kfBodies = {};
    flat.forEach(function (r) {
      const m = /^@keyframes\s+([A-Za-z0-9_-]+)/.exec(r.sel);
      if (m) { kfNames.add(m[1]); kfBodies[m[1]] = r.body; }
    });

    if (!flat.some(function (r) { return /\.p1\b/.test(r.sel) && /animation\s*:/.test(r.body); })) {
      add('FAIL', null, '找不到部件触发规则（选择器含 .p1 且声明 animation）');
    }
    if (!flat.some(function (r) { return /prefers-reduced-motion/.test(r.sel); })) {
      add('FAIL', null, '缺少 @media (prefers-reduced-motion: reduce) 降级');
    }
    if (!flat.some(function (r) { return /transform-box\s*:\s*fill-box/.test(r.body); })) {
      add('WARN', null, '没有 transform-box: fill-box（旋转 / 缩放会绕画布原点）');
    }
    flat.forEach(function (r) {
      if (/\binfinite\b/.test(r.body) && !/\.is-/.test(r.sel)) {
        add('WARN', null, '选择器 ' + r.sel.slice(0, 60) + ' 用了 infinite（动作型循环一律不做；状态循环请用 .is-* 类）');
      }
    });

    const OKP = new Set(['transform', 'opacity', 'stroke-dashoffset', 'animation-timing-function']);
    Object.keys(kfBodies).forEach(function (k) {
      const body = kfBodies[k];
      if (/transform\s*:\s*none/.test(body)) add('WARN', null, '@keyframes ' + k + ' 里出现 transform: none（会吃掉定位用的 transform）');
      const props = new Set();
      const re = /([a-z-]+)\s*:/g;
      let m;
      while ((m = re.exec(body))) props.add(m[1]);
      props.forEach(function (p) {
        if (!OKP.has(p)) add('WARN', null, '@keyframes ' + k + ' 动了 ' + p + '（只允许 transform / opacity / stroke-dashoffset）');
      });
    });

    let m1;
    const re1 = /--an(\d+)\s*:\s*([^;}]+)/g;
    while ((m1 = re1.exec(css))) {
      const val = m1[2].trim();
      if (val.indexOf('var(') === 0) { add('WARN', null, '--an' + m1[1] + ' 用了 var()，无法静态校验：' + val); continue; }
      const nm = val.split(/\s+/)[0];
      if (!kfNames.has(nm)) add('FAIL', null, '--an' + m1[1] + ' 引用了不存在的 @keyframes：' + nm);
    }
    let m2;
    const re2 = /animation\s*:\s*var\(--an\d+\s*,\s*([A-Za-z0-9_-]+)/g;
    while ((m2 = re2.exec(css))) {
      if (!kfNames.has(m2[1])) add('FAIL', null, 'animation 的默认原子不存在：' + m2[1]);
    }

    flat.forEach(function (r) {
      const icons = [];
      const reI = /\.ic-([a-z0-9-]+)/g;
      let mi;
      while ((mi = reI.exec(r.sel))) icons.push(mi[1]);
      if (!icons.length) return;
      const decls = [];
      const reA = /--an(\d+)/g;
      let ma;
      while ((ma = reA.exec(r.body))) decls.push(ma[1]);
      icons.forEach(function (n) {
        if (!raw[n]) { add('FAIL', n, 'CSS 里声明了不存在的图标 .ic-' + n); return; }
        const markup = String(raw[n] || '');
        decls.forEach(function (idx) {
          const p = PARTS[Number(idx) - 1];
          if (!p) { add('FAIL', n, '声明了 --an' + idx + '，但 spec.parts 只有 ' + PARTS.length + ' 个'); return; }
          if (!new RegExp('class="[^"]*\\b' + p + '\\b').test(markup)) {
            add('FAIL', n, '声明了 --an' + idx + '（部件 ' + p + '），但图标里没有这个部件');
          }
        });
      });
    });

    const widths = new Set();
    flat.forEach(function (r) {
      if (!/\.ic\b|\.ic-/.test(r.sel)) return;
      const re4 = /stroke-width\s*:\s*([\d.]+)/g;
      let m4;
      while ((m4 = re4.exec(r.body))) widths.add(m4[1]);
    });
    if (widths.size > 2) {
      add('WARN', null, '图标线宽有 ' + widths.size + ' 种（' + [...widths].join(' / ') + '），通常只应有 1–2 种');
    }
  }
}

const fails = issues.filter(function (it) { return it.level === 'FAIL'; });
const warns = issues.filter(function (it) { return it.level === 'WARN'; });

if (asJson) {
  console.log(JSON.stringify({ icons: names.length, fails: fails, warns: warns }, null, 2));
} else {
  issues.forEach(function (it) {
    console.log('[' + it.level + '] ' + (it.icon ? it.icon + ': ' : '') + it.msg);
  });
  console.log('');
  console.log(names.length + ' 个图标，' + fails.length + ' FAIL，' + warns.length + ' WARN');
}

process.exit(fails.length || (strict && warns.length) ? 1 : 0);
