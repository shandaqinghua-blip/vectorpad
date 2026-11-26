# 矢量画板 · VectorPad

## 项目简介

面向课堂示意图、流程图和报告配图的浏览器矢量工具。打开画板即可拖拽图形、输入文字、调整属性并保存为可复用的工程文件。作品数据保存在浏览器或本地文件中。

![矢量画板界面](docs/media/interface.png)

[绘制与旋转示例 GIF](docs/media/draw-and-rotate.gif) · [浏览器操作录屏 MP4，约 63 秒](docs/media/vectorpad-demo.mp4)

## 在线体验

本机开发体验地址为 `http://127.0.0.1:5173/`，运行下文的开发命令后可打开。公网地址将在参赛团队关联自己的 GitHub 仓库并触发 GitHub Pages 工作流后生成。[首次上传和发布步骤](docs/architecture.md#首次上传与发布)

## 功能清单

| 赛题要求 | 首版情况 | 实现入口 |
| --- | --- | --- |
| 基础绘图 | 已实现矩形、椭圆、直线、箭头和自由画笔，可拖拽预览 | `src/tools/drawTool.ts`、`src/components/CanvasStage.tsx` |
| 文字工具 | 已实现多行输入、文字再编辑、字体、字号、颜色、字重、对齐及行高 | `src/components/TextOverlay.tsx`、`src/components/Inspector.tsx` |
| 对象操作 | 已实现单选、多选、框选、移动、缩放、旋转、复制粘贴、删除和置顶置底 | `src/components/CanvasStage.tsx`、`src/store/editorStore.ts` |
| 颜色与样式 | 已实现填充、描边、颜色面板、预设色、线宽、透明度及线型 | `src/components/Inspector.tsx` |
| 本地保存和打开 | 已实现 `.vproj.json` 文件存取、版本校验及 IndexedDB 草稿恢复 | `src/io/projectFile.ts`、`src/io/autosave.ts` |
| 撤销／重做 | 已实现 100 条历史 | `src/core/history.ts` |
| PNG／SVG | 已实现 PNG 1–3 倍和保留文本节点的 SVG，支持透明背景 | `src/io/exportPng.ts`、`src/io/exportSvg.ts` |
| 图层管理 | 新建、重命名、排序、显隐、锁定和不透明度，支持跨层移图及撤销删除 | `src/components/LayerPanel.tsx`、`src/core/layers.ts` |
| 吸附与排版 | 对象边缘和中心、画布边缘和中线、网格吸附。多选支持六向对齐和横纵等距 | `src/components/useCanvasSnapping.ts`、`src/core/alignment.ts` |
| 连接线 | 矩形和椭圆的端点会随节点变换。支持直线、直角折线，以及拖动端点重接 | `src/components/useConnectorTool.ts`、`src/core/connectors.ts` |
| 对象编组 | 同层对象编组后可整体移动、缩放、旋转和复制，组关系随工程保存 | `src/components/ArrangePanel.tsx`、`src/core/groups.ts` |

## 技术栈

| 位置 | 选型及锁定版本 | 用途 |
| --- | --- | --- |
| 界面 | React 19.3.1 | 工具栏、属性栏、对话框与文档状态展示 |
| 图形渲染 | Konva 10.9.1、react-konva 19.3.2 | 绘制图元、命中处理和变换手柄 |
| 编辑状态 | Zustand 5.1.0 | 管理工具、选中项、剪贴板与文档命令 |
| 核心与构建 | TypeScript 5.9.3、Vite 8.3.8 | 用类型约束文档结构，打包为 `dist/` |
| 核心测试 | Vitest 5.1.1 | 检查几何、命令栈、工程文件和 SVG |
| 本地存储 | 浏览器 IndexedDB、JSON | 自动保存草稿、下载和打开工程 |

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

## 目录结构

- `src/components/` 放 React 工作台、Konva 渲染与属性面板。
- `src/tools/` 放输入动作、预览和图元创建规则。
- `src/store/` 放文档状态与操作入口。
- `src/core/` 放可单测的图元模型、几何和历史。
- `src/io/` 放存取与导出，`tests/` 放单测，`.github/workflows/` 放 CI 和手动发布配置。
- `docs/` 放流程、文件地图、选型、AI 协作和演示材料。

## 文件格式

`.vproj.json` 使用 JSON。当前保存版本为 `2`，读取版本 `1` 会自动升级。`canvas` 保存画布，`layers` 保存图层，`objects` 保存图元及其连接和编组关系，`zOrder` 表示每层由底到顶的绘制顺序。[工程文件格式](docs/file-format.md)

## 快捷键表

| 操作 | 快捷键 |
| --- | --- |
| 选择／矩形／椭圆／直线／箭头／连线／画笔／文字／抓手 | `V`、`R`、`O`、`L`、`A`、`C`、`P`、`T`、`H` |
| 编组／取消编组 | `Ctrl+G`、`Ctrl+Shift+G` |
| 追加或移除选中对象／全选／取消 | `Shift` 单击、`Ctrl+A`、`Esc` |
| 复制／粘贴／原地副本／删除 | `Ctrl+C`、`Ctrl+V`、`Ctrl+D`、`Delete` |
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

React、Konva、react-konva、Zustand、Vite、Vitest 使用 MIT 许可证，TypeScript 使用 Apache-2.0。完整锁定版本见 `package-lock.json`。应用使用系统字体和自绘图标。Krita（主体 GPLv3，单个文件可有不同声明）与 Pixelorama（MIT）作为架构参考，本项目未使用两个项目的源码或素材。项目采用 MIT。[项目许可证](LICENSE) · [Krita 授权](https://krita.org/en/about/license/) · [Pixelorama 授权](https://github.com/Orama-Interactive/Pixelorama/blob/master/LICENSE)

## AI 工具使用声明

| 工具 | 环节 | 人机协作记录 |
| --- | --- | --- |
| Codex | 选型与分层 | AI 比较候选，用户确认方案 A 和五层方案。 |
| Codex | 交互开发 | 用户确定首版必做和进阶边界，AI 编写工作台与图元操作。 |
| Codex | 存取、测试与修复 | AI 编写测试、实测浏览器和修复文字焦点、变换手柄等问题。 |
| Codex | 参赛材料 | AI 整理 README、架构对照与录屏，参赛团队核对署名与提交资料。 |

详见 [AI 协作日志](docs/ai-log.md)。

## 分工与提交记录

本地 Git 已按文档、构建、核心、界面、存取、测试等模块记录提交。可用 `git log --oneline` 查看。参赛负责人提供赛题、确认技术方案和交付范围，Codex 辅助实现与验证。成员实名和参与度排序由参赛负责人根据实际贡献补录。[GitHub 协作步骤](docs/architecture.md#首次上传与发布)
