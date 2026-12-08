---
name: icon-design-motion
description: |
  Design an icon set for a concrete product scenario in a chosen or derived visual style, then
  design and implement a fitting micro-animation for every icon and verify both by rendering.
  Use this skill when the user asks to 设计一套图标 / 做图标系统 / 给图标加动效 / 让图标活起来 /
  图标要有自己的风格, or says "icon set", "icon system", "icon micro-interaction", "animate these
  icons", "our icons look borrowed from three libraries". Trigger on requests like "给这 12 个功能
  做图标并加上 hover 小动效" or "只给这个日历图标加个动效". Do NOT use it for logos or brand marks,
  illustrations or mascots, landing-page or scroll motion, or general UI animation — use your
  agent's page-design or timeline-animation skills for those; it also does not replace an existing
  icon library unless the user explicitly wants a bespoke set.
descriptions:
  zh-Hans: "为具体场景设计一套风格统一的图标，并为每个图标设计只属于它的小动效，最后渲染验证。"
displayNames:
  zh-Hans: "图标设计与动效"
---

# 图标设计与动效

图标不是"画一张小图再让它动"。先定一套语言——**规格**（网格 / 线宽 / 端点 / 色彩槽位 / 细节密度）
加 **动效语法**（原子 / 节拍 / 触发 / 边界）——再让每个图标用这套语言讲一件只有它能讲的事。
风格是参数组合，不是模板；动效是"这件事发生了"，不是装饰。

## Inputs to collect

缺下面这些就问，不要猜（整套交付建在猜的方向上，返工最贵）：

- **场景与尺寸**：图标用在哪（导航 / 按钮 / 品类入口 / 状态 / 空态），最小显示尺寸（16 / 20 / 24 / 32），亮暗背景，是否有可复用的品牌色与设计令牌。
- **清单与分组**：要几个、怎么分组、每个的名字与一句话含义。
- **风格方向**：用户指定就照做；没有就从场景推导（`references/style-system.md`），给两个候选方向（各一句话 + 签名动作 + 一个代表图标的描述）让用户选。风格是设计语言，方向错了整套白做。
- **动效边界**：是否允许动效、触发方式（悬停 / 聚焦 / 点击 / 进入视口 / 状态切换）、单次时长上限、是否要求 `prefers-reduced-motion` 降级。
- **交付形态**：纯 SVG 字符串 / Vue 组件 / React 组件 / sprite / 图标字体，以及目标项目路径。

其余（网格、线宽、原子、节拍）由你按 `references/` 定下来，并在交付时写明。

## Procedure

1. **定规格，写成 `spec` 对象 + 一段人话**
   网格（默认 24）、live area 内边距（默认 2）、线宽、端点与转角、圆角、色彩槽位、细节密度上限、命名规则、节拍。
   原因：一致性是"看起来像一套"的唯一来源；先定规格再画，50 个图标才不会散。
   详见 `references/style-system.md`（风格预设、签名动作、光学平衡、命名）。

2. **给每个图标写一句话：它是什么 + 它在做什么**
   例："票根，票心被点亮"。再据此拆部件：主体轮廓 + 1–4 个可动部件，标出哪个部件承担"这件事发生了"。
   原因：动效是部件的事；整图标一起动等于装饰（见 swap test）。
   详见 `references/icon-construction.md`（隐喻选择、部件拆分、书写约定、常见画法错误）。

3. **用 canonical 格式写图形**
   一个 `icons.js`：IIFE 挂到全局（默认 `ICONSET`，项目要前缀就用 `--global`），导出 `svg(name, cls)` / `raw` / `groups` / `meta` / `spec`。
   只写 inner markup，颜色只用 class，需要描线的路径加 `pathLength="1"` 与描线类。
   原因：统一格式才能被 lint 与总览页脚本消费；SVG 字符串可以无损转成任何框架组件。

4. **定动效语法，再给每个图标挑原子**
   默认三拍：起 0ms → 传 80ms 起（每多一个部件晚一拍）→ 落 320ms 内开始收束；一次性、不循环、回到原位。
   按 `references/motion-grammar.md` 的决策表选原子，并给每个图标写一句"动效故事"（例："三行依次写出 → 对勾最后落笔"）。
   原因：语法统一后，新加的图标自动融入；故事句是验收依据，也能提前暴露"这个图标其实没故事"。

5. **实现动效，与图形解耦**
   `icons.css` 只放三样东西：原子 keyframes、每个图标的 `--anN / --dlN / --duN / --eaN` 声明、触发选择器 + `prefers-reduced-motion`。
   只动 `transform` / `opacity` / `stroke-dashoffset`；每个可动部件显式 `transform-box` + `transform-origin`。
   原因：改风格不动图形，改动效不动画形；悬停是高频动作，不能有 layout 动画。

6. **生成总览页 + 跑 lint**
   `node scripts/build-specimen.mjs --icons <icons.js> --css <icons.css> --out <icons.html>`
   `node scripts/lint-icons.mjs --icons <icons.js> --css <icons.css>`
   原因：lint 抓越界、线宽不一致、部件类名错误、引用了不存在的原子、声明了不存在的部件、缺少 reduced-motion；总览页让人一次看全。

7. **渲染验证（图标是"看"的，编译通过不等于好看）**
   用 `scripts/shoot.mjs` 在 24px 与 48px、亮色与暗色、冻结中段各渲染一次，并读回计算矩阵确认动效确实发生且回到原位。
   逐条过 `references/verification.md` 的清单。
   原因：冻结中段能看出动效是否真的在动、有没有出界；矩阵读回能看出"是否回到原位"，像素看不出来。

8. **交付**
   给出规格摘要、图标清单（名字 → 含义 → 动效故事）、验证记录、未验证项；接入目标项目时给出转换后的组件 / sprite，并保留 canonical 模块作为唯一来源。

## Output contract

- 文件：`icons.js`（图形）、`icons.css`（动效）、`icons.html`（总览页，默认给）、`ICON-SPEC.md`（规格 + 清单 + 动效故事 + 验证记录）。
- 消息里必须写：规格表、每个图标的动效故事、实际跑过的验证命令与结果、仍未验证的环境（真实设备、其它浏览器、reduced-motion 真机、暗色主题等）。
- 演示或占位内容必须标注；不要凭空编造产品承诺。

## Failure handling

- **风格方向缺失** → 问，不要自己拍（见 Inputs）。
- **两个图标看起来一样** → 换隐喻，不要靠加细节区分；细节加得越多，小尺寸下越糊。
- **做不出"只有它能做"的动作** → 退回更小的动作（一次位移 / 一次描线），不要硬凑；凑出来的动效过不了 swap test。
- **冻结中段看不出变化** → 先查 `transform-box` / `transform-origin`，再查 keyframes 是否被 `animation-fill-mode: both` 的终态覆盖。
- **动效结束后图标变了** → 违反 land on rest；改成对称动作，或在不可见时复位。
- **无头浏览器不可用** → 退化为 lint + 让用户打开 `icons.html`，并明确说明未做视觉验证；不要把"lint 通过"写成"验收通过"。
- **宿主项目已有图标库** → 不要整套替换；只补真正需要的，并按宿主的网格与线宽对齐（或说明为什么必须自建）。

## Examples

**Input**："给一个笔记应用做 8 个图标（新建、搜索、标签、置顶、归档、删除、同步、分享），风格要有自己的味道，hover 时每个图标动一下。"
**Output**：`icons.js` + `icons.css` + `icons.html`；规格 = 24 网格 / 1.5 线宽 / 方头 + miter / 只用 0°、45°、90°；
动效语法 = 三拍、一次性，从 14 个原子库里挑 6 个；每个图标讲一件自己的事（如"折角亮起 → 两行依次写出"）。完整实例见 `references/worked-example.md`。

**Input**："只给现有的 calendar 图标加 hover 动效。"
**Output**：先做 swap test——整图标缩放或旋转过不了；改成"日期格点亮 → 圆点落位 → 涟漪荡开"这类只有日历能做的动作；
只改这一个图标的部件与 CSS 声明，不动其它图标，也不重画整套。

## Windows (win32) platform notes

脚本是 Node.js（零第三方依赖），Windows / macOS / Linux 都能跑；`shoot.mjs` 需要 Node 22+（用到全局 `WebSocket`）。Windows 上用 PowerShell 5.1+：

```powershell
$Skill = "<这个 skill 所在的目录>"
node (Join-Path $Skill "scripts\lint-icons.mjs") --icons .\icons.js --css .\icons.css
node (Join-Path $Skill "scripts\build-specimen.mjs") --icons .\icons.js --css .\icons.css --out .\icons.html
node (Join-Path $Skill "scripts\shoot.mjs") .\shot.json
```

- 读写文件统一 `utf8`；不要用 `Get-Content` / `Set-Content` 改这些文件（PowerShell 5.1 默认 ANSI 会破坏中文），用 Read / Write / Edit 工具。
- 临时产物放 `$env:TEMP`，不要用 `/tmp`。
- `shoot.mjs` 会自动找 Edge / Chrome；找不到时在配置里给 `"browser": "<可执行文件绝对路径>"`。
