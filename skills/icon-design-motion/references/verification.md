# 验证：把图标"看"出来

图标是给人看的，编译通过、lint 通过都不等于好看。三层验证：静态 → 几何 → 运动。

## 1. 静态（脚本）

```powershell
node scripts/lint-icons.mjs --icons .\icons.js --css .\icons.css
```

抓：越出画布、live area 出血、线宽种类过多、部件类名重复或缺失、描线缺 `pathLength`、
引用了不存在的原子、声明了不存在的部件或图标、缺少 reduced-motion、keyframes 动了不该动的属性、命名不合规。
有 FAIL 就先修再往下走；WARN 逐条判断是缺陷还是刻意（例如登记在 `spec.bleed` 的出血）。

## 2. 几何（渲染）

```powershell
node scripts/build-specimen.mjs --icons .\icons.js --css .\icons.css --out .\icons.html
node scripts/shoot.mjs .\shot.json
```

`shot.json` 至少覆盖四种状态（`file` 与 `shot` 都相对配置文件所在目录解析，配置可以跟着项目走；也可以用 `url` 给绝对地址）：

```json
{
  "file": "icons.html",
  "query": "freeze=1",
  "width": 1440, "height": 900, "dpr": 2, "wait": 1200,
  "steps": [
    { "eval": "document.querySelectorAll('svg.ic').length", "log": true },
    { "shot": "shots/icons-24.png" }
  ]
}
```

- `?freeze=1`：把动画冻结在中段（`animation-delay: -150ms; animation-play-state: paused`），静态检查"动效是否真的在动、有没有出界"。
- `?big=1`：放大到 48px，看细节破绽（圆角、端点、交叉处、描线归一化）。
- `?dark=1`：暗色背景，确认强调色在暗底上仍然可读（对比度 ≥ 3:1）。
- 窄屏：`"width": 427, "mobile": true`，确认不换行、不裁切。
- `shoot.mjs` 会打印控制台报错并以非零退出码结束（`"strict": false` 可关掉）。

## 3. 运动（读回矩阵）

像素看不出速度。用 `eval` 在几个时间点读 `getComputedStyle`：

```json
{ "eval": "(function(){document.querySelector('.cell').classList.add('play');return 1;})()", "wait": 60 },
{ "eval": "getComputedStyle(document.querySelector('.cell .ic .p1')).transform", "log": true },
{ "wait": 900 },
{ "eval": "getComputedStyle(document.querySelector('.cell .ic .p1')).transform", "log": true }
```

判据：中段矩阵**不是**单位矩阵（说明真的在动）；结束后的矩阵**是** `none` 或单位矩阵（land on rest）。
多挑几个部件（`p1` / `p2` / `p3`）各测一次，因为延迟不同。

## 4. 清单

- [ ] 24px 下每个图标可辨认，两个图标不会混淆
- [ ] 48px 下不露破绽（圆角、端点、交叉处、描线归一化）
- [ ] 冻结中段确实有变化，且没有部件出界
- [ ] 动效结束后回到原位（land on rest）
- [ ] swap test：每个图标的动作换成别的图标就不成立
- [ ] 同一屏只有一个图标在播；密集列表里只给一拍
- [ ] 强调色在亮底与暗底上都可读
- [ ] `prefers-reduced-motion` 下静止
- [ ] 无控制台报错
- [ ] 命名、分组、meta 一致；演示 / 占位内容已标注

## 5. 降级

无头浏览器不可用时：只跑 lint，并明确告诉用户"视觉验证未做，请打开 `icons.html` 用浏览器看"；
不要把"lint 通过"写成"验收通过"。反过来，lint 报 WARN 但截图确认是刻意设计时，要在交付说明里写清楚是哪一条、为什么保留。
