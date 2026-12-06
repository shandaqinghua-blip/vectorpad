# VectorPad 首版实施方案（历史记录）

本文保留 2026-11-19 的首版方案。首版已完成，当前文件格式和功能应查看 [README](../README.md) 与 [文件地图](architecture.md)。

当时团队已确认 React、TypeScript、Konva、react-konva 和 Zustand。Vite 与 Vitest 分别负责开发构建和核心测试。以最新赛题清单为首版验收依据，完成绘图、文字、对象操作、样式和本地文件五条链路。图层面板、吸附、撤销重做和 PNG/SVG 作为加分项。

## 目录结构与职责

当时计划在 `D:\桌面\vbicoding\vectorpad` 建立独立仓库，集中放源码、测试、发布配置和文档。下面记录最初的目录分工，后续拆分以文件地图为准。

| 计划路径 | 放什么 | 为什么放这里 |
| --- | --- | --- |
| `index.html`、`src/main.tsx`、`src/App.tsx` | 浏览器入口、挂载 React、组装编辑工作台 | 从入口能快速找到页面和首屏结构。 |
| `src/components/` | React 工具栏、画板、属性栏与 Konva 图元组件 | 收集交互，展示状态。画板的网格、图元、手柄在不同渲染层。 |
| `src/tools/` | 形状、文字、选择等工具的输入规则 | 工具独立解释按下、移动、释放和取消。增加工具时可以复用预览、提交、坐标换算。 |
| `src/store/` | Zustand 状态、选择、相机位置、默认样式、剪贴板 | 工具条、画板和属性栏能从同一份状态刷新。 |
| `src/core/` | 文档类型、几何、图元工厂、文档命令 | 业务规则集中，可在没有 UI 的 Node 环境测坐标、顺序和变换。 |
| `src/io/` | JSON 格式校验与保存、草稿读写、可选导出 | 独立验证打开失败与保存往返。源码保持独立于 React 和 Konva。 |
| `tests/` | 核心和文件格式测试 | 覆盖反向拖拽、变换、复制以及文件结构。 |
| `README.md`、`docs/` | 启动方式、架构、依赖与授权、工具使用声明、开发进度、验收和演示脚本 | 评委从仓库进入就能跑通项目，并追溯团队分工。 |

绘图链路为 `React 画板 → tools 解析指针 → Zustand 提交 → core 生成新文档 → React / Konva 重绘`。保存链路为 `当前文档 → io 校验与序列化 → 浏览器下载`。打开文件先完整校验，通过后才替换工作台文档。

## 首版数据模型

- `Doc` 保存 v1 版本、文档 ID、名称、画布宽高和背景、图层、以 ID 为键的对象表、各层对象绘制顺序、创建与修改时间。首版支持一个默认图层，文件结构可容纳多层。
- `DrawObject` 保存矩形、椭圆、直线、箭头、画笔和文字之一。公共字段包括 ID、名称、所属图层、位置、旋转角与缩放比例、样式、显隐和锁定。文字有文本、字体、字号、字重、对齐和行高。
- `ObjectStyle` 保存描边、填色、线宽、透明度和虚线。`activeLayerId`、选中 ID、缩放、预览和剪贴板属于工作台状态。打开文件时校验对象及图层引用，并恢复可用的活动图层。
- 一条实际保存链路包含 `画图 → 变换 → 填色 → 保存 .vproj.json → 新建 → 打开 → 对照对象样式、文字和变换`。

## 编辑与撤销

`core` 定义命令标签、执行和撤销的边界，命令在文档快照间切换。创建、移动缩放、改样式、文字编辑、复制粘贴和删除通过统一入口提交。指针移动期间使用临时预览，松开时提交一次。首版若同时交付历史，容量为 100 条，撤销后执行新操作清空重做栈，撤销及重做后校正选中项。测试验证往返后文档完全一致、分支清除和长拖拽只生成一条命令。

## 渲染与交互

顶部负责文档操作，左侧负责工具切换，中间画板显示网格和图元，右侧负责样式与文字，下方显示缩放和状态。Konva 的 `Stage` 与 `Layer` 提供画板与渲染层，`Transformer` 提供选中图元的缩放和旋转手柄。鼠标位置换算成文档单位后进入工具，文字由浏览器原生输入框编辑。字体来自系统字体栈。界面样式、图标及交互文案由本项目设计。[Konva 变换文档](https://konvajs.org/docs/select_and_transform/Basic_demo.html)

## Krita 源码如何对应本项目

| Krita 源码观察 | VectorPad 的设计 |
| --- | --- |
| `KoShape` 定义图元共用的操作边界，具体形状可有各自的绘制方式。[KoShape.h](https://github.com/KDE/krita/blob/master/libs/flake/KoShape.h#L42-L61) | `core` 定义共用图元数据，每种形状由对应的渲染组件绘制。 |
| `KoShapeManager` 管理当前画布中的形状，选择可以随视图而变。[KoShapeManager.h](https://github.com/KDE/krita/blob/master/libs/flake/KoShapeManager.h#L29-L37) | 保存的文档负责描述对象，状态层单独管理当前选中项。 |
| `DefaultTool` 将移动、缩放和旋转分派给不同的交互策略。[DefaultTool.cpp](https://github.com/KDE/krita/blob/master/plugins/tools/defaulttool/defaulttool/DefaultTool.cpp#L1870-L1925) | 工具层解释交互，核心层统一提交几何变化，Konva 画出操作反馈。 |

README 将把 Krita 和 Pixelorama 记为架构参考，并逐项登记实际使用的依赖及其许可证。Krita 整体为 GPLv3，部分源码文件按各自 SPDX 声明授权。VectorPad 的代码与素材独立编写。[Krita 授权说明](https://krita.org/en/about/license/) · [Pixelorama MIT 许可证](https://github.com/Orama-Interactive/Pixelorama/blob/master/LICENSE)

## 实施和验收顺序

| 阶段 | 交付 | 可验证结果 |
| --- | --- | --- |
| S0b | React / Vite 构建、画布、网格、相机、类型、空文档和测试入口 | 浏览器可打开工作台，可平移缩放，构建和单测成功。 |
| S1 | 直线、矩形、椭圆、自由画笔、样式和选中操作 | 四种图形可同时存在。选中后缩放、旋转、复制粘贴，且能分别改色。 |
| S2 | 文本工具、本地保存和打开 | 画、写、改、存、重新打开，验证内容、字体、字号、颜色和变换往返。 |
| S3 | 稳定性验证、文档、可选进阶功能和演示材料 | 核对五项基础功能，README 命令能复现。以真实浏览器运行录制演示。 |

三个栈相关风险及缓解措施

1. Konva 手柄计算的缩放值和旋转轴要回写到文档。统一规范对象原点并测试旋转后缩放和保存往返。
2. React 重绘可能影响拖拽预览、中文输入法和快捷键处理。预览与已提交文档分别管理，输入时交给原生控件，测试中文输入与 Esc 取消。
3. 画布缩放后，鼠标坐标和手柄尺寸容易错位。相机只变换视图，工具统一接受画布坐标。用 10%、100%、400% 三档复核画图和选择。

计划使用 Windows PowerShell 的 `npm.cmd ci` 安装依赖，`npm.cmd run dev` 启动，`npm.cmd run build` 构建至 `dist/`，`npm.cmd test` 运行 Vitest。GitHub Pages 可用静态发布流程承载 `dist/`，实际公网链接在创建参赛仓库并配置部署后验证。[Vite 构建与发布](https://vite.dev/guide/static-deploy.html#github-pages) · [Vitest 指南](https://vitest.dev/guide/)

## GitHub 如何用于团队协作

Git 在本地保存一次次提交，GitHub 上的独立仓库保存团队可共享的副本。创建名为 `vectorpad` 的空仓库后，将本地项目目录连接为远端 `origin`，推送 `main`。保持 `main` 可运行，每位成员可以从它开一条 `feat/模块名` 分支。例如 `feat/drawing-tools` 负责基础图元。开发者提交并推送分支，发起 Pull Request（合并申请），由另一位成员按验收步骤检查。赛题要求提交记录可追溯，README 可用成员、模块和对应 PR 或提交记录证明分工。[上传本地代码到 GitHub](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github) · [Pull Request 入门](https://docs.github.com/en/pull-requests/get-started/pull-request-quickstart)

### 当时拟定的首次上传步骤

这段命令记录首次建仓的安排，当前仓库已经建立。日常更新请按 [发布说明](architecture.md#首次上传与发布) 检查远端后推送。在 GitHub 点击 **New repository**，创建空仓库 `vectorpad`。仓库有自己的 README 时，创建远端时取消勾选初始化 README。把下方的 `YOUR-ACCOUNT` 换成实际账号名。

```powershell
Set-Location -LiteralPath 'D:\桌面\vbicoding\vectorpad'
git init -b main
git status --short
git add -- docs
git diff --cached --stat
git commit -m "docs: 记录矢量工具架构与选型"
git remote add origin https://github.com/YOUR-ACCOUNT/vectorpad.git
git push -u origin main
```

`init` 在当前项目建立版本记录。`add` 把本次要保存的文档放进暂存区，`diff --cached --stat` 显示即将提交的文件清单，`commit` 把这次快照保存到本地，`push` 再把本地提交上传到 GitHub。已有 Git 仓库时可跳过 `init`，已有 `origin` 时先用 `git remote -v` 确认它指向自己的参赛仓库。[GitHub 使用命令行上传代码](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github)

### 后续每个人怎么开发

先切到 `main` 并同步已合并变更，再创建功能分支。实际改完并验收后，使用 `git add -- 路径` 选中与本次功能有关的文件，提交并推送该分支。

```powershell
git switch main
git pull --ff-only
git switch -c feat/drawing-tools
# 完成绘图工具并验证后，只暂存本次变更。
git add -- src/tools
git commit -m "feat(tools): 添加基础图形绘制"
git push -u origin feat/drawing-tools
```

回 GitHub 打开 **Compare & pull request**，将目标选为 `main`，在说明里写清改了什么、怎么验证、对应哪项比赛要求。确认 PR 页面中 **Files changed** 范围正确，再由团队检查并合并。[GitHub 创建 PR](https://docs.github.com/en/pull-requests/how-tos/create-pull-requests/creating-a-pull-request)
