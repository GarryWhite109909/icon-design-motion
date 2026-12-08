# 实例：一套笔记应用的 8 个图标

一个完整走完流程的原创实例，用来示范"语言"是怎么落地的。可运行版本在仓库的 `examples/notes-icons/`
（`icons.js` / `icons.css` / 生成的 `icons.html`）；只安装 skill 时不会带上这个目录，本文件已包含复现所需的全部内容。

## 规格

| 项 | 值 |
| --- | --- |
| 网格 / live area | 24 / pad 2 |
| 线宽 | 1.5 |
| 端点 / 转角 | `square` / `miter`（`stroke-miterlimit: 2.2`：防御性设置，以后出现 45° 尖角时会自动削成斜面而不是刺出去） |
| 圆角 | 0–1（结构形体不倒圆角） |
| 色彩槽位 | `o` 墨线（`currentColor`）/ `v` 强调面 |
| 强调色 | 青绿 `#0E8F7E`（`--icon-accent`），只给"正在发生"的那一个部件 |
| 细节密度 | 每个图标 3–4 个元素 |
| 节拍 | 起 0ms / 传 80ms / 落 320ms 内开始收束，一次性，不循环 |
| 签名动作 | **只允许 0° / 45° / 90°**，结构形体至少带一个 45° 切角 |
| 分组 | 动作 8 个，每个都讲一件它自己的事 |

为什么是这套参数：笔记应用的气质是"纸、笔、归档"，要精确而不是圆润；方头 + 45° 切角让它和圆头线型图标库一眼可分；
单一强调色部件同时是色彩规则和动效规则。

## 8 个图标的动效故事

| 图标 | 故事 | 部件（按动画顺序） |
| --- | --- | --- |
| note 新建笔记 | 折角亮起 → 两行依次写出 | 折角 p1 / 两行 p2 p3 |
| search 搜索 | 镜片里的高光亮起 → 镜片转 12° → 手柄外探 | 高光 p1 / 镜片 p2 / 手柄 p3 |
| tag 标签 | 标签绕孔轻摆 → 孔点亮 | 标签 p1 / 孔 p2 |
| pin 置顶 | 钉身落下 → 钉杆扎进 → 钉帽回弹 | 钉身 p1 / 钉杆 p2 / 钉帽 p3 |
| archive 归档 | 盖子抬起 → 把手亮起 | 盖 p1 / 把手 p2 |
| trash 删除 | 盖子弹起 → 桶身轻晃 → 竖条亮起 | 盖 p1 / 桶身 p2 / 竖条 p3 |
| sync 同步 | 两支箭头绕中心转半圈 → 中心点点亮 | 上箭头 p1 / 下箭头 p2 / 中心点 p3 |
| share 分享 | 三个点依次亮起 → 连线画出 | 三个点 p1 p2 p3 / 连线 p4 |

## 三个代表性写法

```js
// 强调面画在主体之前：折角的斜边与主体的斜边重合，画在后面会盖掉主体斜边的一半线宽
note: '<path class="v p1" d="M15 3.5v4h4z"/>' +
      '<path class="o" d="M6 3.5h9l4 4V20.5H6z"/>' +
      '<path class="o d p2" pathLength="1" d="M9 12h7"/>' +
      '<path class="o d p3" pathLength="1" d="M9 16h5"/>',

// 要绕图标中心转的部件：描线类部件必须配 pathLength="1" + 描线类
pin: '<rect class="v p1" x="9.5" y="9" width="5" height="6" rx="0.8"/>' +
     '<path class="o d p2" pathLength="1" d="M12 15v6"/>' +
     '<path class="o p3" d="M7 4.5h10l-1.5 4.5h-7z"/>',

// 四个部件：三个点依次亮起，两根连线合成一条 path 一起描出
share: '<circle class="o p1" cx="6" cy="12" r="2.4"/>' +
       '<circle class="v p2" cx="18" cy="7.5" r="2.4"/>' +
       '<circle class="o p3" cx="18" cy="16.5" r="2.4"/>' +
       '<path class="o d p4" pathLength="1" d="M8.4 11.2l7.2-2.9M8.4 12.8l7.2 2.9"/>',
```

```css
.ic-note { --an2: ic-draw; --an3: ic-draw; --ea2: var(--ease-decay); --ea3: var(--ease-decay); }
.ic-tag .p1 { transform-origin: 28% 25%; }        /* 绕孔摆：孔在标签包围盒的 28% / 25% 处 */
.ic-sync .p1, .ic-sync .p2 { transform-box: view-box; transform-origin: 12px 12px; }
.ic-sync { --an1: ic-turn; --an2: ic-turn; --rot: 180deg; --du2: var(--t4); --an3: ic-pop; }
.ic-share { --an4: ic-draw; --ea4: var(--ease-decay); }
```

## 做这套实例时踩到的五件事

1. **要绕图标中心转的部件不能用 `fill-box`**。`sync` 的两支箭头如果用 `transform-box: fill-box`，会各自绕自己包围盒的中心转，整圈散开；
   改成 `transform-box: view-box; transform-origin: 12px 12px` 才是绕图标中心转。
2. **强调面要画在主体之前**。`note` 的折角与主体斜边重合，画在后面会把主体斜边的一半线宽盖掉，斜边看起来变细。
3. **描线只能用在 `<path>` 上，并且要 `pathLength="1"`**。`pin` 的钉杆是 path，所以能"扎进去"；钉帽是 path 但不需要描线，钉身是 rect，都不能描线。
4. **强调色部件要"长在"图形上**——孔在标签里、把手在盒身上、竖条在桶里、中心点在两支箭头之间。悬空的强调色看起来像脏点。
5. **部件编号 = 绘制顺序**。`pin` / `trash` / `share` 最初都是按"画起来顺手"排的，改成 p1 → p4 之后，动画顺序和叠放顺序一致，读代码时不用来回对。

## 怎么验证这套实例

```powershell
node skills/icon-design-motion/scripts/lint-icons.mjs --icons examples/notes-icons/icons.js --css examples/notes-icons/icons.css
node skills/icon-design-motion/scripts/build-specimen.mjs --icons examples/notes-icons/icons.js --css examples/notes-icons/icons.css --out examples/notes-icons/icons.html
node skills/icon-design-motion/scripts/shoot.mjs shot.json
```

`shot.json` 里用 `?freeze=1` 看冻结中段、`?big=1` 看 48px、`?dark=1` 看暗底；再用 `eval` 读回 `getComputedStyle(...).transform` 确认中段不是单位矩阵、结束回到单位矩阵。
