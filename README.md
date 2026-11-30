# 矢量画板 · VectorPad

## 项目简介

面向课堂示意图、流程图和报告配图的浏览器矢量工具。打开画板即可拖拽图形、输入文字、调整属性并保存为可复用的工程文件。作品数据可保存在浏览器或本地文件中，也可通过只读链接分享，或在浏览器之间直接同步。

![矢量画板界面](docs/media/interface.png)

[首版绘制与旋转示例 GIF](docs/media/draw-and-rotate.gif) · [首版浏览器操作录屏 MP4，约 63 秒](docs/media/vectorpad-demo.mp4)

## 在线体验

本机开发体验地址为 `http://127.0.0.1:5173/`，运行下文的开发命令后可打开。公网地址将在参赛团队关联自己的 GitHub 仓库并触发 GitHub Pages 工作流后生成。[首次上传和发布步骤](docs/architecture.md#首次上传与发布)

## 功能清单

| 功能 | 实现情况 | 实现入口 |
| --- | --- | --- |
| 基础绘图 | 已实现矩形、椭圆、直线、箭头和自由画笔，可拖拽预览 | `src/tools/drawTool.ts`、`src/components/CanvasStage.tsx` |
| 文字工具 | 已实现多行输入、文字再编辑、字体、字号、颜色、字重、对齐及行高 | `src/components/TextOverlay.tsx`、`src/components/Inspector.tsx` |
| 对象操作 | 已实现单选、多选、框选、移动、缩放、旋转、复制粘贴、删除和置顶置底 | `src/components/CanvasStage.tsx`、`src/store/editorStore.ts` |
| 颜色与样式 | 已实现填充、描边、颜色面板、预设色、线宽、透明度及线型 | `src/components/Inspector.tsx` |
| 本地保存和打开 | 已实现 `.vproj.json` 文件存取、版本校验及 IndexedDB 草稿恢复 | `src/io/projectFile.ts`、`src/io/autosave.ts` |
| 撤销／重做 | 已实现 100 条历史 | `src/core/history.ts` |
| PNG／SVG／PDF | PNG 1–3 倍、保留文本节点的 SVG，以及页面图像式 PDF。支持当前页和选区，PDF 也可导出全部页 | `src/components/ExportDialog.tsx`、`src/io/` |
| 图层管理 | 新建、重命名、排序、显隐、锁定和不透明度，支持跨层移图及撤销删除 | `src/components/LayerPanel.tsx`、`src/core/layers.ts` |
| 吸附与排版 | 对象边缘和中心、画布边缘和中线、网格吸附。多选支持六向对齐和横纵等距 | `src/components/useCanvasSnapping.ts`、`src/core/alignment.ts` |
| 连接线与标签 | 端点随图形移动，可拖动重接。支持直线、自动避让图形的直角折线和手动折点，形状与连线均可添加标签 | `src/core/connectors.ts`、`src/core/labels.ts` |
| 对象编组 | 同层对象编组后可整体移动、缩放、旋转和复制，组关系随工程保存 | `src/components/ArrangePanel.tsx`、`src/core/groups.ts` |
| 流程图与模板 | 搜索并绘制判断菱形、输入输出、开始／结束及泳道。内置学生登录、项目组织结构模板，可按连接关系自动排版 | `src/core/templates.ts`、`src/core/autoLayout.ts` |
| 多页 | 一个工程最多 24 页，各页有独立的画布、图层和对象，可重命名或撤销删除 | `src/core/pages.ts`、`src/components/PageStrip.tsx` |
| 素材与路径 | 导入 PNG、JPEG、WebP 和 SVG 基础形状或路径。支持钢笔、节点、曲线控制点以及合并、交集、差集 | `src/io/importAsset.ts`、`src/core/paths.ts` |
| 分享与协作 | 小型图稿可生成只读快照链接。两人交换连接码后可实时编辑，独立对象的修改会合并 | `src/io/shareLink.ts`、`src/io/collaboration.ts` |
| 精确编辑 | 中心坐标、尺寸、旋转角度、等比缩放；复制／粘贴对象外观 | `src/components/GeometryPanel.tsx`、`src/core/appearance.ts` |
| 组件复用 | 收藏对象或整张连通图，带缩略图的本地组件库，可插入其他工程 | `src/components/ComponentLibrary.tsx`、`src/io/componentLibrary.ts` |
| 文档组织 | 搜索对象及文字、一键定位、复制页面、修改项目名和当前画布 | `src/components/ObjectOutline.tsx`、`src/core/pages.ts` |

## 技术栈

| 位置 | 选型及锁定版本 | 用途 |
| --- | --- | --- |
| 界面 | React 19.3.1 | 工具栏、属性栏、对话框与文档状态展示 |
| 图形渲染 | Konva 10.9.1、react-konva 19.3.2 | 绘制图元、命中处理和变换手柄 |
| 编辑状态 | Zustand 5.1.0 | 管理工具、选中项、剪贴板与文档命令 |
| 核心与构建 | TypeScript 5.9.3、Vite 8.3.8 | 用类型约束文档结构，打包为 `dist/` |
| 核心测试 | Vitest 5.1.1 | 检查几何、命令栈、工程文件和 SVG |
| 本地存储 | 浏览器 IndexedDB、JSON | 自动保存草稿、下载和打开工程 |
| 按需加载 | svgpath 2.6.0、polygon-clipping 0.15.7 | 解析 SVG 路径命令和计算轮廓布尔运算 |
| 分享与协作 | 浏览器压缩 API、WebRTC 数据通道 | 生成自包含链接和在两端之间同步图稿 |

## 架构说明

```mermaid
flowchart LR
    UI[界面与画板] --> Tool[工具规则]
    Tool --> State[编辑器状态]
    State --> Core[文档、几何和命令]
    State --> IO[保存、恢复、导出]
    IO --> Core
```

按下和拖动只显示预览，松开后才将编辑动作提交到文档。一笔画、一段移动对应一步撤销。画板上的网格、选框和手柄只用于编辑，导出只读取存有真实图元的文档。SVG 文字以 `<text>` 保留，可在图形软件中继续改字。Krita 和 Pixelorama 的源码对照及每个文件的职责见开发文档。[架构与文件地图](docs/architecture.md)

## 快速开始

运行环境为 Node.js 22.12 或更新版本及 npm。本地实测使用 Node.js 24 和 Microsoft Edge。Windows PowerShell 用 `npm.cmd`，macOS、Linux 可用 `npm`。

```powershell
Set-Location -LiteralPath 'D:\桌面\vbicoding\vectorpad'
npm.cmd ci
npm.cmd run dev
```

打开终端打印的本地地址后，依次选择 **矩形 → 拖出图形 → 选择 → 旋转 → 保存**。再点 **新建 → 打开**，选择刚下载的 `.vproj.json`。

| 命令 | 可验证结果 |
| --- | --- |
| `npm.cmd run typecheck` | 严格类型检查通过 |
| `npm.cmd test` | 核心单测通过 |
| `npm.cmd run build` | 生成 `dist/index.html` 与静态资源 |
| `npm.cmd run preview` | 用浏览器验证生产构建 |

## 工作台与新功能

顶部集中放文件操作，左侧按选择、形状、路径和文字排列工具；右侧分为「属性／图层／组件」三个标签。点击右上角面板按钮可收起侧栏。窄屏默认收起面板，展开后显示在画布下方。网格和吸附开关位于画布上方。

1. 选择 **新建 → 学生登录流程**。选中形状或箭头，在属性栏的「图形标签」中改字。需要重排时，按 Esc 清空选择后点击「从上到下」或「从左到右」。
2. 选择直角连接线后点击「添加拖动点」，拖动画布上的实心控制点指定走线。点击「恢复自动」清除手动折点。
3. 用画布上方的「＋」添加页面。点「导入」放入图片或 SVG。导入的 SVG 基础形状转换成可编辑路径，复杂样式和文字可能被简化或跳过。
4. 用钢笔逐点勾线，按 Enter 完成，或点击首点闭合。用节点工具拖控制点，双击节点可以切换曲率。选择同层闭合路径后可做合并、交集、差集。布尔运算会把曲线近似成短线段。
5. 从「导出」选择格式和范围。PDF 适用于整份画稿交付，页面内容以图像保存。SVG 保留矢量和文字。
6. 「分享」可生成含画稿数据的只读链接。实时协作由两人交换邀请和确认码建立连接。双方保持页面打开，同一对象同时修改时保留发起方的版本。部分校园或公司网络可能阻止直连。

7. 选中一个图元，在「位置与尺寸」里输入中心坐标、宽高和角度。宽高表示对象自身方向上的尺寸，旋转后不会变成外接矩形的宽高；锁形按钮控制等比缩放。输入完成后按 Enter 或移开焦点提交，按 Esc 取消。
8. 点击「复制样式」或按 `Ctrl+Alt+C` 取样，选中目标后点击「粘贴样式」或按 `Ctrl+Alt+V`。文字对象之间会复制字体和排版；文字颜色粘贴到线条时转换为线条颜色。
9. 在「组件」标签收藏选中图元，再点击缩略图插入当前页面。组件保留内部连线和编组，存放在当前浏览器，最多 30 个、总计 8 MB。迁移设备时，可把组件插入工程再保存为文件。在「图层」搜索对象名称、文字或图层名，点击定位按钮或双击对象可定位画布。页面栏可复制当前页，顶部项目名可重命名工程。

界面和画板仍可静态部署。SVG 导入、轮廓计算、PDF 和协作在使用时才加载。大图片导入时会缩小并压缩，画板只渲染当前页面。2026-11-30 生产构建的编辑器首屏 JS 和 CSS 合计约 203 kB（gzip），上一版约 198 kB；组件库及缩略图按需加载，本轮未增加依赖。

## 目录结构

- `src/components/` 放 React 工作台、Konva 渲染与属性面板。
- `src/tools/` 放输入动作、预览和图元创建规则。
- `src/store/` 放文档状态与操作入口。
- `src/core/` 放可单测的图元模型、几何和历史。
- `src/io/` 放存取与导出，`tests/` 放单测，`.github/workflows/` 放 CI 和手动发布配置。
- `docs/` 放流程、文件地图、选型、AI 协作和演示材料。

## 文件格式

`.vproj.json` 使用 JSON。当前保存版本为 `3`，读取版本 `1` 或 `2` 会自动升级。`canvas` 保存画布，`layers` 保存图层，`objects` 保存图元及其连接和编组关系，`zOrder` 表示每层由底到顶的绘制顺序，其他页面放在 `page` 下。[工程文件格式](docs/file-format.md)

## 快捷键表

| 操作 | 快捷键 |
| --- | --- |
| 选择／矩形／椭圆／直线／箭头／连线／画笔／文字／抓手 | `V`、`R`、`O`、`L`、`A`、`C`、`P`、`T`、`H` |
| 钢笔／节点 | `B`、`N` |
| 编组／取消编组 | `Ctrl+G`、`Ctrl+Shift+G` |
| 追加或移除选中对象／全选／取消 | `Shift` 单击、`Ctrl+A`、`Esc` |
| 复制／粘贴／原地副本／删除 | `Ctrl+C`、`Ctrl+V`、`Ctrl+D`、`Delete` |
| 复制／粘贴外观 | `Ctrl+Alt+C`、`Ctrl+Alt+V` |
| 移动 1 或 10 个画布单位 | 方向键、`Shift` + 方向键 |
| 临时关闭吸附 | 按住 `Alt` |
| 绘制正方形和正圆，直线和箭头按 15° 步进 | 绘图时按住 `Shift` |
| 等比缩放／按 15° 旋转 | 拖拽变换手柄时按住 `Shift` |
| 编辑多行文字／完成／取消 | `Enter`、`Ctrl+Enter`、`Esc` |
| 撤销／重做 | `Ctrl+Z`、`Ctrl+Shift+Z` 或 `Ctrl+Y` |
| 缩放／适应窗口／100% | 滚轮，或 `Ctrl+=`、`Ctrl+-`。`Ctrl+0`、`Ctrl+1` |
| 平移 | 抓手工具、空格拖拽或中键拖拽 |
| 保存／打开／导出 | `Ctrl+S`、`Ctrl+O`、`Ctrl+E` |

## 第三方资源与许可证

React、Konva、react-konva、Zustand、Vite、Vitest 使用 MIT 许可证，TypeScript 使用 Apache-2.0。完整锁定版本见 `package-lock.json`。应用使用系统字体和自绘图标。Krita（主体 GPLv3，单个文件可有不同声明）与 Pixelorama（MIT）作为架构参考，本项目未使用两个项目的源码或素材。svgpath 和 polygon-clipping 使用 MIT，间接依赖 splaytree 使用 MIT，robust-predicates 使用 Unlicense。项目采用 MIT。[项目许可证](LICENSE) · [Krita 授权](https://krita.org/en/about/license/) · [Pixelorama 授权](https://github.com/Orama-Interactive/Pixelorama/blob/master/LICENSE)

## AI 工具使用声明

| 工具 | 环节 | 人机协作记录 |
| --- | --- | --- |
| Codex | 选型与分层 | AI 比较候选，用户确认方案 A 和五层方案。 |
| Codex | 交互开发 | 用户确定首版必做和进阶边界，AI 编写工作台与图元操作。 |
| Codex | 存取、测试与修复 | AI 编写测试、实测浏览器和修复文字焦点、变换手柄等问题。 |
| Codex | 功能差距迭代 | 用户提出改进范围和轻量要求，AI 协助实现、兼容迁移及测试。 |
| Codex | 参赛材料 | AI 整理 README、架构对照与录屏，参赛团队核对署名与提交资料。 |

详见 [AI 协作日志](docs/ai-log.md)。

## 分工与提交记录

本地 Git 已按文档、构建、核心、界面、存取、测试等模块记录提交。可用 `git log --oneline` 查看。参赛负责人提供赛题、确认技术方案和交付范围，Codex 辅助实现与验证。成员实名和参与度排序由参赛负责人根据实际贡献补录。[GitHub 协作步骤](docs/architecture.md#首次上传与发布)
