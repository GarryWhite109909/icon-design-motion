#!/usr/bin/env node
// 仓库自检：SKILL.md 引用的 references/*.md 必须存在；skill 目录里不应有给人看的文档；frontmatter 名称与目录一致。
// 用法: node tools/check-skill-links.mjs
// 退出码: 0 = 通过；1 = 有问题

import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const skillDir = join(root, 'skills', 'icon-design-motion');
const mdPath = join(skillDir, 'SKILL.md');

if (!existsSync(mdPath)) { console.error('missing skills/icon-design-motion/SKILL.md'); process.exit(1); }
const md = readFileSync(mdPath, 'utf8');

let bad = 0;

const nameMatch = /^---\r?\n([\s\S]*?)\r?\n---/.exec(md);
const name = nameMatch ? /^name:\s*(.+)$/m.exec(nameMatch[1]) : null;
if (!name || name[1].trim() !== 'icon-design-motion') {
  console.error('frontmatter name must be icon-design-motion');
  bad++;
}

const refs = [...new Set([...md.matchAll(/references\/([A-Za-z0-9_-]+\.md)/g)].map((m) => m[1]))];
for (const r of refs) {
  if (!existsSync(join(skillDir, 'references', r))) { console.error('missing references/' + r); bad++; }
}

const forbidden = ['README.md', 'CHANGELOG.md', 'INSTALLATION.md', 'INSTALLATION_GUIDE.md', 'QUICK_REFERENCE.md'];
for (const f of readdirSync(skillDir)) {
  if (forbidden.includes(f)) { console.error('skill directory should not contain ' + f); bad++; }
}

const scripts = join(skillDir, 'scripts');
for (const f of readdirSync(scripts)) {
  if (!f.endsWith('.mjs')) continue;
  if (!existsSync(join(scripts, f))) { console.error('missing scripts/' + f); bad++; }
}

console.log(bad ? bad + ' problem(s)' : 'ok: ' + refs.length + ' references resolve, package structure clean');
process.exit(bad ? 1 : 0);
