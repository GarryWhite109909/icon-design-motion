# 画图标：隐喻、部件与书写约定

## 1. 每个图标先写一句话

`它是什么 + 它在做什么`。例：

| 图标 | 一句话 | 可动部件 |
| --- | --- | --- |
| 票根 | 票根，票心被点亮 | 票身（摆）、虚线（走）、票心（点亮） |
| 表单 | 表单，三行写完后打勾 | 三行（描线）、勾（描线，最后一拍） |
| 铃铛 | 铃铛，响一下 | 铃身（摆）、铃舌（点） |

写不出"它在做什么"的图标，多半是抽象符号——换隐喻，或者接受它只能做最轻的一拍。

## 2. 隐喻选择

- 优先"物体 + 它的动作"：铃会摇、书页会翻、图钉会落、票会摆。
- 避免抽象符号（齿轮代表设置、闪电代表速度这类）——它们没有动作可讲，动效只能变成装饰。
- 两个图标轮廓相同 → 换掉其中一个的隐喻，不要靠加细节区分（细节加得越多，小尺寸越糊）。
- 一个图标只讲一件事；需要讲三件事时，拆成三个图标，或用带文字的按钮。

## 3. 部件拆分（为动效预留）

- 一个图标 = 主体轮廓（不动）+ 1–4 个可动部件（`p1`–`p4`）。
- **可动部件必须是独立的图形元素**，不能和别的部件合成一条 path；否则它一动，整条轮廓都跟着动。
- 需要旋转 / 缩放的部件要能独立设 `transform-origin`（钟的指针、书的右页、文件夹的盖子）。
- 一个部件只承担一个动作；同一个 `pN` 在一个图标里只能出现一次（否则会被同一个动画同时驱动）。
- 部件的绘制顺序 = 动画顺序：先画的先动（`p1` → `p4`）。
- 动效幅度必须留在 live area 内：位移 ≤ 3px、缩放 ≤ 1.5×、涟漪半径 ≤ 2.3× 且必须淡出。

## 4. canonical 书写约定

`icons.js` 是一段 IIFE，挂到全局（默认 `ICONSET`；项目要前缀就用脚本的 `--global`）：

```js
(function (root) {
  var ICONS = {
    bell: '<path class="o p1" d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/>' +
          '<path class="o p2" d="M10 20.5a2 2 0 0 0 4 0"/>' +
          '<circle class="v p3" cx="12" cy="3.6" r="1.2"/>'
  };
  var GROUPS = { ui: ['bell'] };
  var META = { bell: { label: '通知', story: '铃身摇一下 → 铃舌点一下' } };
  function svg(name, cls) {
    return '<svg class="ic ic-' + name + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (ICONS[name] || '') + '</svg>';
  }
  root.ICONSET = {
    svg: svg, raw: ICONS, groups: GROUPS, meta: META,
    spec: { grid: 24, pad: 2, stroke: 1.6, beats: [0, 80, 320], detail: 6, bleed: [] }
  };
})(typeof window !== 'undefined' ? window : globalThis);
```

硬规则：

- 只写 inner markup，不写 `<svg>`；外层由 `svg()` 统一给 `viewBox` / `class` / `aria-hidden` / `focusable`。
- **颜色只用 class**（`o` / `f` / `v` / `vs`），不要内联 `fill` / `stroke` / `stroke-width` / `style`：宿主项目的 `currentColor`、暗色主题和统一线宽都靠 class 生效。
- 需要描线的路径：加 `pathLength="1"` 和描线类（`d`）；**只有 `<path>` 能这样**，rect / circle 不行。
- 虚线图标（`stroke-dasharray`）不要加描线类，两套 dasharray 会互相打架。
- 不要用 `id`（同页多个图标会冲突）；不要用 `<g>` 包需要独立变换的部件（`transform-box: fill-box` 在 `g` 上不可靠）；不要用 `transform` 属性（会和 CSS 动画抢同一个属性）。
- 坐标尽量落在 0.5 的倍数上：1.6 线宽下，线中心落在半像素会让边缘发虚。
- 画布外不留东西：所有坐标在 `[0, grid]` 内，主体在 live area `[pad, grid - pad]` 内（刻意出血的部件登记到 `spec.bleed`）。
- 图标本身不带文字、不带业务数据；需要说明时由宿主的 tooltip / aria-label 负责。

## 5. 常见画法错误（都真实踩过）

| 症状 | 原因 | 修 |
| --- | --- | --- |
| 线稿层变成一坨黑 | SVG 默认 `fill: #000` | 线稿 class 统一 `fill: none` |
| 部件绕画布左上角转 | 没设 `transform-origin` | `transform-box: fill-box` + 显式 `transform-origin` |
| 部件该绕图标中心转，却绕自己中心转 | 用了 `fill-box` | `transform-box: view-box` + `transform-origin: 12px 12px`（viewBox 坐标） |
| 描线不动 | 路径没有 `pathLength="1"` | 加上，并确认 CSS 是 `stroke-dasharray: 1 1.2` |
| 动效把定位也吃掉 | keyframes 里写了 `transform: none` | 结尾写回原值（`scale(1)` / `rotate(0deg)`），不要写 `none` |
| 两个部件同步动 | 用了同一个 `pN` | 拆成 `p1` / `p2` |
| 动画只在第一下生效 | `:hover` 触发 + `animation-fill-mode` | 一次性动效用 `.play`（remove → reflow → add → 定时移除） |
| 小尺寸糊成一团 | 平行线间距 < 2px | 合并或删掉一条 |
| 图标看起来一样大但不一样重 | 用了同一个包围盒而不是关键线 | 按关键线尺寸重画 |
| 强调色部件像游离的点 | 强调部件和主体没有连接关系 | 让它长在图形上（落在杆底、轴心、格子里），或给它一条连到主体的线 |

## 6. 接入目标项目

canonical 模块是唯一来源，转换只在最后一步做一次：

- **Vue**：`<svg v-html="inner">` 或把每个图标写成组件；class 保持不变，CSS 原样引入。
- **React**：`dangerouslySetInnerHTML` 或组件化；注意 React 的 `className` 与 SVG 属性名（`stroke-width` → `strokeWidth`）只在转换层处理。
- **sprite**：把 inner markup 塞进 `<symbol id="ic-bell" viewBox="0 0 24 24">`，用 `<use href="#ic-bell">` 引用——**但 `<use>` 内部无法被外部 CSS 逐部件选中，动效会失效**，所以带动效的图标不要走 sprite。
- **图标字体**：动效与描线都会失效，只适合完全静态的图标。

带描线动效的图标不要放进 sprite 或字体：`<use>` 的影子 DOM 里的部件选不中，动画不会播。
