# 动效语法：原子、节拍、触发、边界

动效语法 = **原子**（可复用的物理动作）+ **节拍**（部件之间的时间关系）+ **触发**（什么时候播）+ **边界**（不能做什么）。
语法统一之后，新加的图标自动融入；语法不统一，图标越多越乱。

## 1. 节拍模型（默认）

三拍：**起 0ms → 传 80ms 起 → 落 320ms 内开始收束**。每多一个可动部件就晚一拍（`p1` 0ms、`p2` 80ms、`p3` 160ms、`p4` 240ms），
部件动作时长默认 320ms。4 个部件时总长约 560ms；界面图标只用 1–2 个部件，总长 ≤ 400ms。一次性播放，不循环。

为什么：悬停是高频动作，太长会让人等；部件之间留 80ms 才看得出"先后"，留 0ms 就变成整块一起动。

特殊情形：

| 情形 | 调整 |
| --- | --- |
| 一次性确认（支付成功、落笔） | 允许 400–800ms，一次过冲再落定 |
| 状态切换（菜单 ↔ 关闭） | 200–300ms，`ease-in-out`，不用三拍 |
| 状态型循环（录音中、加载中） | 只允许"状态"循环，线性或正弦，幅度小；动作型循环一律不做 |
| 密集列表（每行都有图标） | 只给一拍，或干脆不动 |

时长与缓动参考（公开方法论 + 实测取值）：

| 用途 | 时长 | 缓动 |
| --- | --- | --- |
| 悬停 / 聚焦反馈 | 120–220ms | `cubic-bezier(.16, 1, .3, 1)` |
| 图标内部部件动作 | 240–320ms | 带一次回弹的 ease-out |
| 描线 / 落笔 | 320–480ms | `cubic-bezier(.2, .8, .2, 1)` |
| 状态切换 | 200–300ms | `ease-in-out` |
| 一次性确认 | 400–800ms | 过冲后落定 |

## 2. 原子库（14 个，可增）

| 原子 | 物理含义 | 用在哪 | 关键点 |
| --- | --- | --- | --- |
| `draw` | 描线 | 写字、画线、打勾、连线 | 需要 `pathLength="1"` + 描线类 |
| `pop` | 鼓起 | 点亮、被选中 | 1 → 1.45 → 1，40% 处到峰值 |
| `swing` | 摆动 | 悬挂物（铃、票、袋） | 35% 到最大角，70% 回摆 30%，`--sw` 控制角度 |
| `rise` | 拔高 | 柱子、条形、增长 | `transform-origin: 50% 100%`，60% 过冲 1.14 |
| `ripple` | 涟漪 | 传播、确认、定位 | 1 → 2.3 并淡出，必须淡出否则会露出画布 |
| `steam` | 升腾 | 热气、上升 | 位移 + 透明度，缓动用 wave |
| `blink` | 闪灭 | 提示、强调 | 只动 opacity |
| `nod` | 点头 | 轻推、方向提示 | 位移 1.5–3px，`--dy` 控制方向 |
| `turn` | 转动 | 工具、星星、指针 | `--rot` 控制角度 |
| `drop` | 落位 | 图钉、落子、落点 | 从 -5px 落下并回弹一次 |
| `flip` | 翻面 | 书页、卡片 | `scaleX` 1 → .12 → 1 |
| `beat` | 心跳 | 心跳、脉冲 | 两次鼓起（1.18 / 1.1） |
| `dash` | 走虚线 | 虚线、进度 | 独立 keyframes，不要和描线类混用 |
| `spread` | 分开 | 双环、关闭、展开 | 两个部件反向位移，`--dx` |

新增原子的规则：一个原子 = 一个物理动作；只动 `transform` / `opacity` / `stroke-dashoffset`；
幅度钳制在 live area 内；结尾回到原值（不要写 `transform: none`）；命名用动词。

## 3. 怎么给一个图标挑原子

| 图标在讲什么 | 首选 | 备选 |
| --- | --- | --- |
| 写字 / 画线 / 打勾 | `draw` | `dash` |
| 亮起 / 被选中 | `pop` | `blink`、`ripple` |
| 悬挂物在动 | `swing` | `nod` |
| 升起 / 增长 | `rise` | `steam` |
| 转动（工具、星星、指针） | `turn` | `flip` |
| 落下 / 定位 | `drop` | `nod` |
| 荡开 / 传播 | `ripple` | `spread` |
| 分开 / 合上 | `spread` | `flip` |
| 脉冲 / 心跳 | `beat` | `pop` |

挑选顺序：先按"它在做什么"选，再看这个动作是否**只有这个图标能做**。

## 4. 两条硬规则（验收依据）

**swap test**：把这组 keyframes 原样贴到另一个图标上，如果看起来也成立，那它就是装饰——删掉，或换成只有这个图标能做的动作。
整图标缩放 / 旋转 / 位移几乎总是过不了。

**land on rest**：动效结束后，图标必须和动效前一模一样（不循环、不留残余位移或缩放）。
四种实现方式：对称动作、在不可见时复位（淡出后回位）、动作本身返回、一次性播放后由脚本移除类。
说不出用的是哪一种，就说明这个动作还没做完。

## 5. 触发

- **悬停 / 聚焦**：CSS 里用一条 `:is(.play, <宿主选择器…>) .ic .pN` 规则统一驱动，宿主选择器由项目给出（按钮、导航项、行、菜单项）。
- **一次性进入**（进入视口、切换品类、状态变化）：脚本加 `.play`（remove → `void el.offsetWidth` → add → 约 900ms 后移除），保证每次进入都重播。
- 不要用 `:hover` 触发"进入页面就播"的动画；不要让同一屏同时播放多个图标。
- 状态型循环（录音中、加载中）用独立 class（如 `.is-recording`），不要混进 `.play`。

## 6. 边界

- 只动 `transform` / `opacity` / `stroke-dashoffset`；不要动 `d`、`fill`、`stroke-width`、`filter`、`width` / `height`（会触发重排或重绘）。
- 每个可动部件：`transform-box: fill-box` + 显式 `transform-origin`；需要绕**图标中心**转的部件改用 `transform-box: view-box` + viewBox 坐标的 `transform-origin`（例如 `12px 12px`）。
- `prefers-reduced-motion: reduce` 下 `animation: none`（保留静态终态），必须写。
- 一个图标的动画元素 ≤ 4；一个图标引用的原子 ≤ 3 个（复用原子，不为单个图标造新原子）。
- 强调色部件在动效里可以变透明度，但不要变色（变色交给宿主的状态样式）。

## 7. CSS 组织（图形与动效解耦）

```css
.ic { display: inline-block; width: 24px; height: 24px; flex: none; overflow: visible; color: inherit; vertical-align: -5px; }
.ic .o { fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
.ic .f { fill: currentColor; stroke: none; }
.ic .v { fill: var(--icon-accent); stroke: none; }
.ic .vs { fill: none; stroke: var(--icon-accent); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.ic .d { stroke-dasharray: 1 1.2; }
.ic .p1, .ic .p2, .ic .p3, .ic .p4 { transform-box: fill-box; transform-origin: 50% 50%; }

@keyframes ic-pop { 0% { transform: scale(1); } 40% { transform: scale(1.45); } 100% { transform: scale(1); } }
@keyframes ic-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }

/* 一条规则驱动所有部件；p2 / p3 / p4 同理，默认延迟 80 / 160 / 240ms */
:is(.play, .ibtn:hover, .ibtn:focus-visible) .ic .p1 {
  animation: var(--an1, ic-pop) var(--du1, 320ms) var(--ea1, ease-out) var(--dl1, 0ms) both;
}

/* 每个图标只写它和默认值不同的部分 */
.ic-bell { --an1: ic-swing; --sw: 12deg; --an2: ic-nod; --dy: 1.5px; }
.ic-check { --an1: ic-draw; --ea1: var(--ease-decay); }

@media (prefers-reduced-motion: reduce) {
  .ic .p1, .ic .p2, .ic .p3, .ic .p4 { animation: none !important; }
}
```

`--anN` / `--dlN` / `--duN` / `--eaN` 分别是部件 N 的原子、延迟、时长、缓动。
原子名加 `ic-` 前缀，图标专属参数（`--sw` / `--dy` / `--dx` / `--rot`）写在图标自己的规则里。
