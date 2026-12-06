# VectorPad · 矢量画板

VectorPad 面向需要绘制课堂示意图、实验流程和报告配图的学生。画图、改字和排版都在浏览器中完成。连接线随节点移动，常用流程可收藏为组件。编辑好的工程可以再次打开，也能导出为 SVG、PNG 或 PDF。

![工作台](docs/media/interface.png)

## 参赛材料

协同码力实践挑战 · 赛道一（原创项目）· 赛题二（轻量级矢量绘图 / 示意图工具）。

- [项目演示视频（约 1 分 30 秒）](docs/media/vectorpad-final-demo.mp4)展示绘图、文字排版、对象变换、工程文件保存与打开，以及图层、对齐、组件复用和 PNG/SVG 导出。
- [评审与验收指南](docs/review-guide.md)列出操作步骤、预期结果和对应材料。[学生登录示例工程](docs/examples/student-login.vproj.json)可下载并拖到画布上打开。
- [开发文档](docs/architecture.md)说明五层结构和模块关系。[项目开发进度](docs/ai-log.md)附有对应提交。[成员排名](docs/team.md)按参赛确认顺序列出。
- [第三方资源与许可证](#第三方资源与许可证) · [AI 工具使用声明](#ai-工具使用声明) · [分工与提交记录](#分工与提交记录)

## 运行项目

开发需要 Node.js 22.12 或更新版本和 npm。项目在 Windows、Node.js 24 和 Edge 上验证。下载仓库或运行 `git clone https://github.com/shandaqinghua-blip/vectorpad.git`，进入包含 `package.json` 的文件夹，再在 PowerShell 执行：

```powershell
npm.cmd ci
npm.cmd run dev
```

macOS 和 Linux 使用 `npm` 代替 `npm.cmd`。浏览器地址以终端输出为准，通常是 `http://localhost:5173/`。

第一次使用可以从「新建 → 学生登录流程」开始。选中一个节点，修改右侧的标签和颜色，再点「保存」。下载的 `.vproj.json` 可以用「打开」重新加载，也可以拖到画布打开。要输出报告插图，使用「导出」。

| 命令 | 用途 |
| --- | --- |
| `npm.cmd run dev` | 启动开发服务器，修改代码后刷新页面 |
| `npm.cmd test` | 检查文档编辑、几何、连接关系和文件格式 |
| `npm.cmd run typecheck` | 检查 TypeScript 类型 |
| `npm.cmd run build` | 检查类型并生成 `dist/` |
| `npm.cmd run preview` | 本地预览已经构建好的网站 |

GitHub 仓库：[shandaqinghua-blip/vectorpad](https://github.com/shandaqinghua-blip/vectorpad)。上传代码后，「构建与单测」自动执行；网站通过「手动发布到 GitHub Pages」工作流发布。实际访问地址见部署任务的输出。[上传和发布步骤](docs/architecture.md#首次上传与发布)

## 能做什么

| 工作 | 已有功能 |
| --- | --- |
| 绘图 | 矩形、椭圆、直线、箭头、自由画笔，流程图形状和两种内置模板 |
| 写字 | 多行文字、字体、字号、字重、颜色、对齐、行高，图形与连线标签 |
| 编辑对象 | 选择、框选、多选、拖动、缩放、旋转、编组、复制粘贴、删除、撤销重做 |
| 精确排版 | 中心坐标和尺寸输入、锁定比例、对齐、等距分布、网格和对象吸附 |
| 连接流程 | 跟随节点的连接线、直角走线、拖动重接、手动折点、按连接关系自动布局 |
| 管理文档 | 图层显隐和锁定、多页、页面副本、对象搜索定位、项目重命名 |
| 复用内容 | 复制样式、本地组件收藏、导入图片和 SVG、钢笔和路径节点编辑、轮廓运算 |
| 交付 | 本地工程存取、拖入打开工程或导入素材、浏览器草稿恢复、PNG/SVG/PDF 导出、只读快照链接、双端直连协作 |

## 界面怎么用

顶部放新建、打开、保存、导入、分享和导出。左侧选择工具，中间画布上方切换页面、网格和吸附。右侧三个标签分别放属性、图层和组件，右上角面板按钮可以收起侧栏。

- **拖入文件**：将一个 `.vproj.json` 从文件管理器拖到画布可打开工程。拖入 PNG、JPEG、WebP 或 SVG 会向当前图层导入素材。
- **修改位置与尺寸**：选中一个图元后输入数值，按 Enter 或移开焦点提交，Esc 取消。宽高沿图元自身方向测量；锁形按钮控制等比缩放。
- **复用样式**：先选来源，点「复制样式」，再选目标并点「粘贴样式」。文字之间也会复制字体和排版。
- **收藏组件**：选中一个或多个对象，在「组件」点加号。点收藏项的缩略图可插入其他工程，内部连线和编组一起保留。
- **查找对象**：在「图层」搜索名称、标签、文字或图层名。双击结果或点定位按钮，把对象移到视野中。
- **编辑连线**：选中直角连接线，点「添加拖动点」指定走线；「恢复自动」清除手动折点。
- **编辑路径**：钢笔逐点勾线，Enter 完成，点首节点闭合。节点工具可拖控制点，双击节点切换曲率。
- **制作多个方案**：在页面栏点「＋」新建页面，或在当前页菜单里选择「复制当前页」。

## 使用边界

组件库保存在当前浏览器，最多 30 个、总计 8 MB。换设备前，可把需要的组件插入工程，再下载工程文件。草稿同样属于当前浏览器，状态栏显示「草稿已保存」表示本次写入完成。

一个工程最多 24 页，撤销历史保留 100 步。SVG 导入支持基础形状和路径，复杂样式或文字可能被简化或跳过。轮廓运算会把曲线近似为短线段。PDF 中每页保存为图像，SVG 则保留矢量和文字。

只读链接包含生成时的图稿快照。双端协作需要双方交换连接码并保持页面打开；同一对象同时修改时保留发起方版本，部分网络可能无法直连。

## 技术和目录

React 负责界面，Konva 负责画板渲染，Zustand 保存编辑状态，TypeScript 约束文档数据。Vite 构建网站，Vitest 验证核心行为。SVG 路径解析使用 svgpath，轮廓运算使用 polygon-clipping。依赖版本固定在 `package.json` 和 `package-lock.json`。

代码分成五层：

| 目录 | 职责 |
| --- | --- |
| `src/components/` | 界面、画板，以及与浏览器交互的 React hooks |
| `src/tools/` | 把按下、拖动和松开解释为绘图动作 |
| `src/store/` | 当前文档、选择、剪贴板和编辑命令入口 |
| `src/core/` | 图元数据、坐标计算、图层关系、页面和历史 |
| `src/io/` | 文件校验、导入导出、本地存储和分享 |

画矩形时，画板把鼠标坐标交给工具；松开鼠标后，状态层调用核心函数生成新文档，界面再重绘。保存时，存取层读取这份文档。网格、选框和手柄不写进工程，也不进入导出图稿。

`App.tsx` 组装工作台；文件与草稿处理在 `useProjectFiles.ts`，快捷键在 `useEditorShortcuts.ts`。读代码可以从这三个文件开始，再看 `editorStore.ts` 中的操作入口。[架构与文件地图](docs/architecture.md) · [维护说明](docs/maintenance.md) · [工程文件格式](docs/file-format.md)

组件库、SVG 导入、轮廓运算、导出和协作模块按需加载。提交版构建的首屏 JS 与 CSS 合计约 204 kB（gzip，按构建产物估算）。

## 快捷键

| 操作 | 快捷键 |
| --- | --- |
| 选择／矩形／椭圆／直线／箭头／连线 | `V`、`R`、`O`、`L`、`A`、`C` |
| 画笔／文字／抓手／钢笔／节点 | `P`、`T`、`H`、`B`、`N` |
| 编组／取消编组 | `Ctrl+G`、`Ctrl+Shift+G` |
| 全选／取消选择 | `Ctrl+A`、`Esc` |
| 追加或移除选择 | `Shift` 单击 |
| 复制／粘贴／原地副本／删除 | `Ctrl+C`、`Ctrl+V`、`Ctrl+D`、`Delete` |
| 复制／粘贴样式 | `Ctrl+Alt+C`、`Ctrl+Alt+V` |
| 微调位置 1 或 10 个画布单位 | 方向键、`Shift` + 方向键 |
| 临时关闭吸附 | 按住 `Alt` |
| 绘制正方形、正圆或按 15° 步进绘制线条 | 绘图时按住 `Shift` |
| 等比缩放／按 15° 旋转 | 拖拽手柄时按住 `Shift` |
| 完成／取消文字编辑 | `Ctrl+Enter`、`Esc` |
| 撤销／重做 | `Ctrl+Z`、`Ctrl+Shift+Z` 或 `Ctrl+Y` |
| 缩放／适应窗口／100% | 滚轮、`Ctrl+=`、`Ctrl+-`、`Ctrl+0`、`Ctrl+1` |
| 平移 | 抓手工具、空格拖拽或中键拖拽 |
| 保存／打开／导出 | `Ctrl+S`、`Ctrl+O`、`Ctrl+E` |

## 第三方资源与许可证

React、Konva、react-konva、Zustand、Vite、Vitest 使用 MIT 许可证，TypeScript 使用 Apache-2.0。完整锁定版本见 `package-lock.json`。应用使用系统字体和自绘图标。Krita（主体 GPLv3，单个文件可有不同声明）与 Pixelorama（MIT）作为架构参考，本项目未使用两个项目的源码或素材。svgpath 和 polygon-clipping 使用 MIT，间接依赖 splaytree 使用 MIT，robust-predicates 使用 Unlicense。项目采用 MIT。[项目许可证](LICENSE) · [Krita 授权](https://krita.org/en/about/license/) · [Pixelorama 授权](https://github.com/Orama-Interactive/Pixelorama/blob/master/LICENSE)

## AI 工具使用声明

项目负责人提供题目、参考仓库与验收条件，确认 React、TypeScript、Konva、Zustand 的方案，确定先交付可运行版本，并提出界面改版、功能补齐和轻量化要求。Codex 参与方案比较、实现与重构、测试编写、浏览器验证及文档整理。

例如，围绕「保存后仍可编辑」的要求，Codex 实现工程文件读写和版本兼容，并通过工程往返、关系恢复、SVG 输出及坏文件保留画布的检查验证结果。围绕轻量要求，使用按需加载处理导出和协作。各阶段的决定、产物及验证见[项目开发进度](docs/ai-log.md)与[评审与验收指南](docs/review-guide.md)。

## 分工与提交记录

团队参与排名见[成员排名](docs/team.md)。项目负责人负责需求整理、技术方案确认和迭代反馈。Git 保存功能及文档变更，可用 `git log --oneline` 查看。

早期讨论保存在 [技术选型](docs/tech-decision.md)、[首版方案](docs/implementation-plan.md) 和 [需求确认记录](docs/requirements-clarifications.md)。这些文件保留当时的范围和取舍，当前功能以本文及实际代码为准。
