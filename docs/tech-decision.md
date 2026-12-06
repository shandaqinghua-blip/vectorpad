# VectorPad 技术选型记录

评估日期 2026-11-19。本文保留当时比较过的方案、选择理由和风险。涉及 v1 模型与目录分工的内容是首版设计，当前实现见 [文件地图](architecture.md)。团队已于 2026-11-19 确认方案 A，后续实施设计见 [首版实施方案](implementation-plan.md)。

## 整体架构

这是一个本地优先的浏览器编辑器。界面接收输入，工具把输入解释为绘图操作，状态层把操作交给核心逻辑，存取层负责把文档保存为草稿或导出为文件。

| 模块 | 职责 | 为什么要单独放 |
| --- | --- | --- |
| `components/` 界面与渲染层 | 放工具栏、属性面板、画布、网格和选框。把鼠标位置换算成画布坐标，再交给当前工具。 | 缩放画布时，图元在文档中的位置保持一致。网格、参考线和手柄只是编辑辅助。 |
| `tools/` 工具策略层 | 每种工具处理自己的按下、移动、释放和取消。拖动时给出预览，完成时提交一条操作命令。 | 矩形和画笔有不同的输入规则，却能复用同一个提交入口。 |
| `store/` 状态层 | 持有当前文档、选中对象、活动图层和编辑历史，统一接收命令并通知界面。 | 工具栏、画布和属性面板读取同一份状态，撤销后也能一起更新。 |
| `core/` 核心层 | 放文档模型、几何计算、命令及历史。检查图层与对象关系，并计算操作执行和撤销后的文档。 | 单测可以直接验证坐标、图层顺序和撤销结果，核心层独立于界面框架和渲染库。 |
| `io/` 存取与导出层 | 校验和读写 `.vproj.json`、存浏览器草稿、生成 SVG 和 PNG。以核心文档为输入。 | 保存与导出遵循同一份对象数据，可以分别验证坏文件、隐藏图层过滤和文本导出。该层保持独立于 UI 框架和渲染库。 |

以画矩形为例，`components → tools → store → core`。鼠标移动只更新预览，抬起时才创建对象。`store` 发布变更后，界面绘制新矩形，`io` 从已提交的文档写入草稿。撤销、重做和导出读取的都是这份文档状态。

文档 v1 沿用 `Doc` 的字段和层级。`layers` 定义图层顺序，`objects` 按 ID 查找图元，`zOrder` 定义每个图层的对象顺序。每个对象在所属图层的 `zOrder` 中恰好出现一次，文档至少有一个图层。`activeLayerId` 按编辑器状态处理，导入和撤销后由状态层从有效图层中选取。几何及变换以画布单位保存，应用缩放和相机位置只影响显示。项目文件与 SVG 导出共享同一套图元数据，SVG 依图层和对象顺序生成节点。

## 候选方案比较

「满足」表示有明确实现路径，「部分满足」表示三周工期或验收环境仍有关键前提，「不满足」表示与条件冲突。判断基于赛题提示词和官方资料，属于设计评估。实际兼容性、性能和工期以选型后验证为准。

| 候选 | ① 零安装 | ② SVG 保留图元和文字 | ③ 非破坏变换、可撤销 | ④ 本科团队三周可维护 | ⑤ 自研编辑能力 | ⑥ 核心可单测 |
| --- | --- | --- | --- | --- | --- | --- |
| A · Web／TypeScript／React／Konva + react-konva／Zustand | 满足。可把编译后的网页文件静态托管。 | 满足。模型逐对象生成 SVG，文字写成 `<text>`。 | 满足。`Transformer` 提供缩放和旋转手柄，操作结果通过自研命令写入模型。 | 部分满足。手柄和选中检测可复用，React 和 TypeScript 熟悉度待确认。 | 满足。Konva 负责绘制与基础交互，工具、文档、历史和导出由项目实现。 | 满足。文档、几何和历史可以在无浏览器的 JavaScript 运行环境中测试。 |
| B · Web／TypeScript／原生 Canvas 2D | 满足。使用浏览器原生画布，可静态托管。 | 满足。SVG 从对象数据生成，Canvas 只绘制屏幕画面。 | 满足。可自研对象变换、手柄和变更历史。 | 部分满足。需同时自研对象树、指针命中、手柄和文本覆盖层，三周风险高。 | 满足。浏览器提供基础绘图指令，编辑能力全部由项目实现。 | 满足。几何和文档可以脱离 Canvas 运行。 |
| C · Web／TypeScript／SVG DOM | 满足。浏览器原生显示 SVG，可静态托管。 | 满足。显示层可直接渲染图元，导出仍由独立模块生成，排除编辑辅助和外部样式依赖。 | 满足。浏览器提供图元事件，八个缩放手柄、旋转和命令历史需自研。 | 部分满足。基础图元容易呈现，手柄与事件处理需自研，200 对象性能需实测。 | 满足。SVG 提供图元表达，编辑、持久化和独立导出仍自研。 | 满足。几何、历史和序列化可由纯逻辑测试，真实指针交互留给浏览器验收。 |
| D · Godot 4／GDScript | 部分满足。有 Web 导出，但依赖 WebAssembly 和 WebGL 2.0，首屏时间及设备兼容性待实测。 | 满足。可从文档手写 SVG，保留原图元与 `<text>`。 | 满足。可用引擎节点展示变换，并独立实现命令入栈规则。 | 部分满足。引擎学习、Web 输入、草稿持久化和静态部署同时带来成本。 | 满足。Godot 提供通用引擎，工具与文档管线可独立实现。 | 满足。核心用纯数据编写，可用无窗口运行方式验证。 |
| E · Web／TypeScript／Vue／Konva + vue-konva／Pinia | 满足。编译后的网页文件可静态托管。 | 满足。独立导出模块从对象模型生成 SVG。 | 满足。Vue 可接用 `Transformer`，绑定选中节点和提交历史需由项目处理。 | 部分满足。仅当团队更熟 Vue 时可减少学习时间，仍需处理工具事件与变换同步。 | 满足。渲染和全局状态使用通用库，编辑能力由项目实现。 | 满足。纯核心模块与 Vue、Pinia、Konva 分离后可独立运行。 |

- A 的手柄支持旋转和缩放，缩放修改的是 `scaleX` 与 `scaleY`，后续需要将变换提交为文档命令。[Konva 变换文档](https://konvajs.org/docs/select_and_transform/Basic_demo.html) · [React 绑定](https://konvajs.org/docs/react/index.html) · [Zustand](https://github.com/pmndrs/zustand)
- B 将图元绘制到位图，C 使用浏览器中的 SVG 节点。两种方案的文件均可从独立对象模型输出，SVG 的 `<text>` 和 `<tspan>` 可保留文字及多行布局。[HTML Canvas 标准](https://html.spec.whatwg.org/multipage/canvas.html) · [SVG 结构](https://www.w3.org/TR/SVG2/struct.html) · [SVG 文本](https://www.w3.org/TR/SVG2/text.html)
- D 的 Web 导出包含引擎文件，浏览器内 `user://` 的持久化依赖 IndexedDB。这个条件须在实际评审环境核对。核心测试可用 Godot 的无窗口运行模式。[Godot Web 导出文档](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html) · [Godot 命令行文档](https://docs.godotengine.org/en/stable/tutorials/editor/command_line_tutorial.html)
- E 有 Konva 的 Vue 绑定与变换手柄示例，官方示例需要手动绑定选中节点。Pinia 提供 Vue 应用跨组件的状态共享。[Vue 绑定](https://konvajs.org/docs/vue/index.html) · [Vue 变换文档](https://konvajs.org/docs/vue/Transformer.html) · [Pinia 官方说明](https://pinia.vuejs.org/introduction.html)
- 浏览器草稿可使用 IndexedDB，成品页面可由静态托管发布。首次断网打开所需的分发形式由团队确认。[IndexedDB 规范](https://www.w3.org/TR/IndexedDB/) · [GitHub Pages 官方说明](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)

## 当时的决策记录

方案 A 已获确认。表中未填写的技术熟悉度和备选方案决策人没有后续记录，不作为实际分工或完成情况的证明。

| 候选方案 | 满足 §3.2 的条款 | 团队熟悉度（1–5） | 三周风险 | 初步结论 | 决策人 | 决策日期 |
| --- | --- | --- | --- | --- | --- | --- |
| A · React + Konva | ①②③⑤⑥；④待团队持续验证 | 待自评 | 中。变换回写、文字编辑、渲染与导出一致性。 | 已确认为首版技术栈。 | 参赛负责人 | 2026-11-19 |
| B · Canvas 2D | ①②③⑤⑥；④待确认 | 待自评 | 高。编辑底层能力集中在同一开发周期。 | 有成熟 Canvas 经验并可明确分工时再评估。 | 待填写 | 待填写 |
| C · SVG DOM | ①②③⑤⑥；④待确认 | 待自评 | 中高。变换手柄、输入状态和更新开销要实测。 | 团队更熟悉 SVG DOM 且能承担手柄实现时作为备选。 | 待填写 | 待填写 |
| D · Godot 4 | ②③⑤⑥；①④待确认 | 待自评 | 高。引擎学习和 Web 分发同时占用工期。 | 本赛期暂不推荐。 | 待填写 | 待填写 |
| E · Vue + Konva | ①②③⑤⑥；④待确认 | 待自评 | 中。变换节点需手动绑定，Vue 经验影响进度。 | 团队熟悉 Vue 明显多于 React 时可优先复核。 | 待填写 | 待填写 |

最终选择 A 的主要理由是：A 借用 Konva 的变换手柄，把主要开发时间留给命令栈、草稿恢复和矢量导出。B 需自建更多编辑交互，三周内调试压力最大。C 易于呈现原生矢量，但手柄和性能仍需单独验证。D 有浏览器引擎启动、兼容和团队学习成本。E 共享 A 的渲染能力，团队更熟 Vue 时再优先评估。

## Pixelorama 架构参照

以下对应关系是 VectorPad 的设计草案。上游以评估当天的 `master` 为查阅对象，其公开仓库标明采用 MIT 许可证。参照范围限定为架构方法。[Pixelorama 仓库](https://github.com/Orama-Interactive/Pixelorama) · [MIT 许可证](https://github.com/Orama-Interactive/Pixelorama/blob/master/LICENSE)

| 上游设计证据 | VectorPad 拟采用的对应设计 |
| --- | --- |
| `Global.gd` 集中发出项目切换、数据修改等通知，并处理撤销和重做的界面反馈。[上游 Global.gd](https://github.com/Orama-Interactive/Pixelorama/blob/master/src/Autoload/Global.gd) | `store/` 统一传递文档变更，视图订阅状态。 |
| `Project.gd` 持有各项目的 `UndoRedo` 并执行撤销和重做。[上游 Project.gd](https://github.com/Orama-Interactive/Pixelorama/blob/master/src/Classes/Project.gd#L181-L195) | `core/` 将文档与命令历史拆成独立模块，测试可直接验证前后文档。 |
| `Tools.gd` 注册各工具，按活动工具分发绘图输入。[上游 Tools.gd](https://github.com/Orama-Interactive/Pixelorama/blob/master/src/Autoload/Tools.gd#L797-L883) | `tools/` 按单一工具拆分，释放指针时提交统一格式的操作。 |
| 撤销和重做通知读取命令名称。[上游通知代码](https://github.com/Orama-Interactive/Pixelorama/blob/master/src/Autoload/Global.gd#L1182-L1192) | 命令自带中文操作名，状态栏可以显示「已撤销：移动对象」。 |
| 项目有图层和帧，每一帧在各图层拥有对应的绘制单元 `Cel`。[上游 Project.gd](https://github.com/Orama-Interactive/Pixelorama/blob/master/src/Classes/Project.gd#L52-L59) · [上游 Frame.gd](https://github.com/Orama-Interactive/Pixelorama/blob/master/src/Classes/Frame.gd) | 文档使用单帧的 `Layer`、`DrawObject` 和 `zOrder`，适合静态课程示意图。 |
| 像素图层的 `PixelCel` 保存图像数据并更新纹理。[上游 PixelCel.gd](https://github.com/Orama-Interactive/Pixelorama/blob/master/src/Classes/Cels/PixelCel.gd) | `Doc` 保存图元的形状、样式和变换，界面可按选定的渲染技术重绘。 |
| `ExportProfile` 保存导出设置。现有 SVG 路径接收像素图并为非透明像素输出小矩形。[上游项目导出配置](https://github.com/Orama-Interactive/Pixelorama/blob/master/src/Classes/Project.gd#L116-L121) · [上游 SVG 生成器](https://github.com/Orama-Interactive/Pixelorama/blob/master/src/Autoload/Export.gd#L826-L852) | `io/` 管理格式选项，SVG 由文档对象生成，矩形仍是矩形，多行文字仍是 `<text>` 与 `<tspan>`。 |
