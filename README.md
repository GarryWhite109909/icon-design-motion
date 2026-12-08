# icon-design-motion

让 AI agent 学会「设计一套图标，并为每个图标设计只属于它的小动效」的 skill。

![示例总览页](examples/notes-icons/preview.png)

图标不是「画一张小图再让它动」。这个 skill 把流程拆成两件可执行的事：

1. **先定一套语言** —— 规格（网格 / 线宽 / 端点 / 色彩槽位 / 细节密度）+ 动效语法（原子 / 节拍 / 触发 / 边界）
2. **再让每个图标用这套语言讲一件只有它能讲的事** —— 例：「折角亮起 → 两行依次写出」

风格是参数组合而不是模板；动效是「这件事发生了」而不是装饰。

## 它能做什么

- 按场景推导风格，或按你指定的风格，设计一整套图标（给出规格表 + 一个签名动作，而不是抄某个图标库）
- 为每个图标设计 1–4 个部件的小动效，并写出「动效故事」
- 产出可运行的 `icons.js`（图形）+ `icons.css`（动效）+ `icons.html`（总览页）
- 自带三个零依赖脚本：图标校验器、总览页生成器、无头浏览器截图 / 交互驱动
- 强制渲染验证：24px / 48px、亮暗、冻结中段、矩阵读回（确认动效真的发生、且回到原位）

## 安装

把 `skills/icon-design-motion/` 整个目录复制到你的 agent 的 skills 目录，然后重开一个会话：

| Agent | 目标目录 |
| --- | --- |
| Claude Code | `~/.claude/skills/icon-design-motion/` |
| MiniMax Code（Mavis） | `~/.minimax/skills/icon-design-motion/` |
| 其它读取 `SKILL.md` 的 agent | 它自己的 skills 根目录 |

## 怎么用

直接说需求即可触发，例如：

- 「给这 12 个功能做图标并加上 hover 小动效，风格要有自己的味道」
- 「只给这个日历图标加个动效」
- "our icons look borrowed from three libraries"

也可以直接点名 `icon-design-motion`。

## 目录

```
skills/icon-design-motion/
  SKILL.md                    触发描述、输入清单、8 步流程、输出契约、失败处理
  references/
    style-system.md           规格字段、场景→风格推导表、6 个风格预设、签名动作、光学平衡
    icon-construction.md      隐喻选择、部件拆分、canonical 书写约定、常见画法错误
    motion-grammar.md         三拍节拍、14 个动效原子、挑原子决策表、swap test / land on rest
    worked-example.md         一套 8 图标的完整实例
    verification.md           三层验证（静态 / 几何 / 运动）与验收清单
  scripts/
    lint-icons.mjs            校验越界、live area、线宽、部件类名、描线归一化、原子引用、reduced-motion
    build-specimen.mjs        生成图标总览页（播放 / 冻结中段 / 放大 48px / 深色）
    shoot.mjs                 无头 Chrome / Edge 截图与交互驱动
examples/notes-icons/         可运行示例（worked-example.md 那一套）
tools/check-skill-links.mjs   仓库自检：SKILL.md 的 references 链接与包结构
```

## 自己跑一遍

需要 Node 18+；`shoot.mjs` 需要 Node 22+ 和本机的 Chrome / Edge / Chromium。脚本零第三方依赖。

```bash
node skills/icon-design-motion/scripts/lint-icons.mjs --icons examples/notes-icons/icons.js --css examples/notes-icons/icons.css
node skills/icon-design-motion/scripts/build-specimen.mjs --icons examples/notes-icons/icons.js --css examples/notes-icons/icons.css --out examples/notes-icons/icons.html
node skills/icon-design-motion/scripts/shoot.mjs examples/notes-icons/shot.json
```

第三条会重新生成 `examples/notes-icons/preview.png`（冻结在动画中段的 2x 截图）。配置里的 `file` 与 `shot` 都相对配置文件解析，所以可以原样提交进仓库。

## 几条贯穿全流程的硬规则

- 风格 = 参数 + 一个签名动作；先写规格再画，否则图标一多就散。
- 每个动效要过 **swap test**：这套 keyframes 贴到别的图标上还成立，说明它只是装饰。
- 每个动效要过 **land on rest**：结束后图标必须和动效前完全一致。
- 只动 `transform` / `opacity` / `stroke-dashoffset`；必须写 `prefers-reduced-motion` 降级。
- 图标是「看」的：lint 通过不等于好看，必须渲染验证。

## 关于来源

方法来自一套真实交付的图标系统；仓库里的实例、示例与脚本都是按同一方法重新写的原创内容，不含任何第三方图标库的图形。

## License

MIT
