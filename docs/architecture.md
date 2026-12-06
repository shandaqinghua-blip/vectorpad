# 开发文档与文件地图

## 整体分工

界面层接收鼠标和键盘输入；工具层解释绘制手势；状态层维护当前文档与编辑命令；核心层计算图元、页面和历史的变化；存取层负责文件及浏览器存储。相机、拖动预览留在画布组件中，选中项和剪贴板放在状态层，只有文档数据写入工程文件。

## 数据如何流动

1. `index.html` 加载 `main.tsx`，`main.tsx` 根据地址打开画板或只读查看页。画板由 `App` 组装工具栏、画布和属性面板。
2. `CanvasStage` 把鼠标位置从屏幕像素换算为画布单位。`drawTool` 根据起点、终点和 Shift 键生成图元草案，移动过程只在覆盖层展示预览。
3. 松开鼠标后，`editorStore` 调用 `core/doc` 更新文档，并把前后快照交给 `core/history`。界面订阅文档并重绘。
4. 点击保存时，`projectFile` 把同一个文档打包为本地 JSON。打开时先校验文件，再由状态层换入文档。导出只读文档，不经过画布叠层。

## 每个文件做什么

| 路径 | 职责和关系 |
| --- | --- |
| `index.html`、`public/favicon.svg` | 浏览器入口和标签页图标。入口加载 React，图标只显示在浏览器。 |
| `package.json`、`package-lock.json` | 前者声明依赖和运行命令，后者固定安装时得到的完整依赖版本。 |
| `tsconfig.json`、`vite.config.ts` | TypeScript 严格检查和 Vite 打包设置。使用相对资源路径让构建支持 GitHub Pages 仓库子目录。 |
| `src/main.tsx` | 把 `App` 挂载到网页，同时引入工作台样式。 |
| `src/App.tsx` | 组装工作台，管理面板和对话框，将文件操作及快捷键交给独立模块。 |
| `src/components/useProjectFiles.ts` | 管理草稿读写及文件操作。文件选择和拖入共用打开与素材导入逻辑，工程校验成功后才替换当前画板。 |
| `src/components/useEditorShortcuts.ts` | 把键盘输入分派给编辑命令和文件操作，避免打字、输入法或对话框操作误触画板。 |
| `src/styles.css` | 控制三栏布局、按钮、工作台配色和窄屏布局。 |
| `src/components/CanvasStage.tsx` | 连接鼠标、工具、文档和 Konva。控制坐标、画板视图、拖动、框选和变换。 |
| `src/components/ObjectNode.tsx` | 把文档中的一个图元转换成矩形、椭圆、线或文字等可渲染节点。 |
| `src/components/drawingMetrics.ts` | 使用浏览器字体度量文字宽高，确定各类对象的变换中心。导出对话框也使用相同的文字度量。 |
| `src/components/LayerPanel.tsx`、`ArrangePanel.tsx` | 管理图层，以及对齐或等距排布选中的对象。一次操作提交一条历史。 |
| `src/components/useCanvasSnapping.ts`、`AlignmentGuides.tsx` | 在绘制、移动和符合条件的缩放期间计算吸附，并把有效参考线画在覆盖层。 |
| `src/components/useConnectorTool.ts`、`useLiveConnections.ts` | 管理点击和拖拽连线，读取画布临时变换以更新拖动中的连接端点。 |
| `src/components/Grid.tsx` | 绘制网格。低倍缩放时降低网格密度，画布单位保持稳定。 |
| `src/components/konva.ts` | 注册项目使用的 Konva 图元，统一渲染适配入口。 |
| `src/components/Inspector.tsx` | 组织属性、图层、组件三个标签，按选择情况显示各类属性面板。 |
| `src/components/AppearancePanel.tsx`、`TextProperties.tsx` | 分别处理颜色、线条、标签，以及文字排版。输入转换成文档命令，便于分别维护。 |
| `src/components/GeometryPanel.tsx`、`NumberField.tsx`、`src/core/preciseTransform.ts` | 输入中心位置、宽高和旋转角度。界面负责提交时机，核心负责保持对象中心的几何计算，便于独立测试。 |
| `src/core/appearance.ts` | 定义外观取样及粘贴规则，让文字、线条、图形之间的颜色转换由同一处处理。 |
| `src/components/ObjectOutline.tsx` | 按名称、标签、文字和图层搜索当前页的对象，选择或定位对象。 |
| `src/components/ComponentLibrary.tsx`、`ComponentPreview.tsx` | 展示收藏、缩略图和插入入口，调用存储层保存组件，调用编辑状态层插入图元。 |
| `src/io/componentLibrary.ts` | 将所选图元转为可独立复用的小文档，校验本地组件格式、数量与体积。 |
| `src/components/ProjectTitle.tsx`、`CanvasSettings.tsx` | 修改项目名及当前画布的尺寸、背景，复用现有历史和保存机制。 |
| `src/components/TextOverlay.tsx` | 使用原生文本框处理多行文字和中文输入法。完成后提交文本修改。 |
| `src/components/NewDocument.tsx`、`ExportDialog.tsx` | 收集新画布参数或导出参数，分别调用文档工厂、模板或 SVG、PNG、PDF 导出。 |
| `src/components/Icon.tsx` | 保存原创控件图标的矢量线条，仅用于工具界面。 |
| `src/tools/drawTool.ts` | 定义工具和快捷键、规范拖拽方向、生成图形、限制画笔采样。 |
| `src/store/editorStore.ts` | 管理文档、选择、默认样式、剪贴板和历史。全选、删除、微调是公共命令，供按钮和快捷键复用。 |
| `src/core/types.ts` | 定义图元、文档、图层和样式数据。所有环节使用同一组类型。 |
| `src/core/doc.ts` | 建空文档、加删改图元、选择验证、复制和调整叠放顺序。 |
| `src/core/geometry.ts` | 计算包围盒、画布坐标转换、比例与旋转中心。 |
| `src/core/layers.ts`、`alignment.ts` | 更新图层及对象归属，并计算吸附、对齐和等距排布。 |
| `src/core/connectors.ts`、`groups.ts` | 计算连接锚点及连线路径，展开整组选择供图层和对象操作复用。 |
| `src/core/orthogonalRouting.ts` | 根据锚点方向、画布上的可见节点和可选的手动折点生成水平、垂直线段。 |
| `src/core/autoLayout.ts`、`templates.ts` | 根据连线推算节点布局，或一次创建带图形和连线的可编辑文档。 |
| `src/core/paths.ts`、`booleanPaths.ts` | 处理路径节点、曲线控制点和轮廓运算。转换后的路径和普通形状共用样式及历史。 |
| `src/core/pages.ts`、`src/components/PageStrip.tsx` | 维护页面顺序及当前页，把切换入口接到编辑器状态。每页使用现有的图层和对象结构。 |
| `src/core/history.ts` | 记录编辑前后状态，执行撤销重做并限制为 100 步。 |
| `src/io/projectFile.ts` | 读写 `.vproj.json`，验证图层和对象关系，发起文件下载。 |
| `src/io/importAsset.ts`、`importSvg.ts` | 将压缩位图或 SVG 的可编辑路径送入当前页。 |
| `src/io/shareLink.ts`、`collaboration.ts` | 生成可解析的只读链接，或对齐协作双方的图稿版本，并处理同时编辑产生的冲突。 |
| `src/io/autosave.ts` | 提供 IndexedDB 读写事务，分别保存最近一次草稿和本地组件库。组件读写共用一个事务，避免多个窗口同时收藏时覆盖彼此。 |
| `src/io/exportSvg.ts`、`exportPng.ts` | SVG 逐图元生成。PNG 将相同的导出内容绘成位图，支持不同尺寸。 |
| `tests/` | 验证几何、文件、排版、关系和工作台操作。`editorCommands.test.ts` 检查全选过滤、微调、删除关联连线及撤销。 |
| `.github/workflows/ci.yml`、`pages.yml` | GitHub 上自动检查测试和构建，手动发布到 GitHub Pages。 |
| `docs/`、`README.md`、`LICENSE` | 保存选型过程、文件格式、验收、演示素材和许可证。 |

## 参考源码与本项目实现

| 上游观察 | 这里的真实实现 |
| --- | --- |
| Krita `KoShape` 的图元共有操作。[源码](https://github.com/KDE/krita/blob/master/libs/flake/KoShape.h#L42-L61) | `core/types.ts` 统一保存图元属性，`ObjectNode.tsx` 将属性映射到节点。 |
| Krita `KoShapeManager` 独立跟踪画布的选择。[源码](https://github.com/KDE/krita/blob/master/libs/flake/KoShapeManager.h#L29-L37) | `editorStore.ts` 记录选择，`CanvasStage.tsx` 渲染选框。选择不写进工程文件。 |
| Krita `DefaultTool` 分开处理移动、缩放和旋转。[源码](https://github.com/KDE/krita/blob/master/plugins/tools/defaulttool/defaulttool/DefaultTool.cpp#L1870-L1925) | `CanvasStage.tsx` 使用独立交互分支，通过 `editorStore.ts` 提交编辑。 |
| Pixelorama `Global.gd` 集中通知编辑变化。[源码](https://github.com/Orama-Interactive/Pixelorama/blob/master/src/Autoload/Global.gd) | `editorStore.ts` 统一向界面提供文档和操作状态。 |
| Pixelorama `Project.gd` 保存项目并调用撤销重做。[源码](https://github.com/Orama-Interactive/Pixelorama/blob/master/src/Classes/Project.gd#L181-L195) | `core/doc.ts` 管文档，`core/history.ts` 管快照历史。 |
| Pixelorama `Tools.gd` 分发当前工具的输入。[源码](https://github.com/Orama-Interactive/Pixelorama/blob/master/src/Autoload/Tools.gd#L797-L883) | `drawTool.ts` 处理不同绘制手势，`CanvasStage.tsx` 路由指针事件。 |
| Pixelorama 撤销提示读取操作名称。[源码](https://github.com/Orama-Interactive/Pixelorama/blob/master/src/Autoload/Global.gd#L1182-L1192) | `core/history.ts` 记录标签，`App.tsx` 在状态栏显示最近操作。 |
| Pixelorama 帧中按图层维护绘制单元。[源码](https://github.com/Orama-Interactive/Pixelorama/blob/master/src/Classes/Frame.gd) | `core/types.ts` 使用单帧文档和图元绘制顺序，针对静态示意图省去时间轴。 |
| Pixelorama 像素层保存图像数据。[源码](https://github.com/Orama-Interactive/Pixelorama/blob/master/src/Classes/Cels/PixelCel.gd) | `core/types.ts` 保存可编辑图元及变换，`ObjectNode.tsx` 独立渲染。 |
| Pixelorama 的 SVG 导出接收合成像素图。[源码](https://github.com/Orama-Interactive/Pixelorama/blob/master/src/Autoload/Export.gd#L826-L852) | `exportSvg.ts` 遍历图元，输出真正的形状和可编辑文字。 |

## 首版验收

1. `npm ci` 在干净目录安装锁定依赖。`npm test` 的 32 项测试、TypeScript 检查和 Vite 生产构建均通过。
2. Windows Microsoft Edge 浏览器实测五种图元、移动缩放旋转、复制粘贴、撤销重做、文字格式、刷新恢复和本地文件往返。版本错误会提示且保留当前文档。
3. 下载的 SVG 保留文字与多行节点，PNG 2 倍输出验证为 2560 × 1440。实际录屏保存在 `docs/media/vectorpad-demo.mp4`。
4. 200 个矩形样例可平移缩放。真实评审机器上的冷启动与稳定帧率将在部署后核对。

## 图层与排版

- 在右侧「图层」标签点击图层名可指定新图元的归属。把选中对象移往另一图层时，先点击目标图层，再点「移入当前图层」。显隐、锁定、排序、跨层移动及删除使用同一条文档命令链。删除含图元的图层前会确认，撤销可恢复图层和其中的对象。
- 画布上方「吸附」控制对象边缘、中心、画布边缘、中线及可见网格的吸附。参考线只显示在画板覆盖层。按住 `Alt` 可临时解除吸附。支持图元绘制、单选和多选移动，以及单个未旋转对象的普通缩放。按住 `Shift` 的比例／角度约束和自由画笔保留原行为。
- 多选两个对象时显示六种对齐操作，至少三个对象时可横向或纵向等距排列。对齐时使用对象几何外框。
- 图层和图元的关联、每层顺序、可见性和不透明度都随 `.vproj.json` 保存。

## 连接线与编组

- 选「连线」工具，在两个矩形或椭圆的边缘依次点击，也可以从一个节点拖到另一个节点。端点存图元编号和边缘位置，拖动及导出时使用节点实时变换。删除节点时，关联连线随同移除，并可在一次撤销中恢复。右侧可将选中的连接线转为当前位置的普通箭头。
- 选中一条连接线后，在右侧「走线方式」切换直线或直角折线。拖动任一端的圆形手柄到另一图形的边缘即可重接。松手时没有有效目标，或按 `Esc` 取消时，原先的连接保留。
- 多选同一图层的图元后，点「编组」即可整体移动、缩放、旋转、复制及跨层移动。排列将一组视为一个单元。复制连接线及其两个节点时会把新连线绑定到副本。单独复制线段会生成一条普通箭头。
- 版本 `3` 记录现有连接、折点和编组。版本 `1`、`2` 的工程打开后可继续编辑。[工程文件格式](file-format.md)

## 2026-11-30 · 工作台与复用模块

整体沿用五层结构：界面收集输入，工具解释绘制动作，状态层管理当前文档和历史，核心层计算图元变化，存取层负责浏览器及文件保存。新增模块通过这条调用链工作，几何和存储代码因此可以独立验证。

| 产品能力参考 | 本轮实现及意义 |
| --- | --- |
| [draw.io 外观样式](https://www.drawio.com/docs/manual/styles/shape-styles/) | 外观取样可批量应用到其他对象，减少重复调色和文字格式调整。 |
| [draw.io Scratchpad](https://www.drawio.com/docs/manual/editor/panels/scratchpad/) | 收藏整组图元和连线，跨工程复用常用节点或流程片段。 |
| 矢量编辑器的精确变换与对象管理 | 数字输入位置、尺寸和旋转；搜索并定位当前页对象；复制页面以制作多个方案。 |

精确调整由 `GeometryPanel → editorStore.change → preciseTransform` 完成。路径的实际中心可能偏离渲染锚点，核心层在旋转或缩放后补偿原点位置，避免对象跳位。宽高采用对象自身方向上的几何尺寸，锁形按钮控制等比缩放。

组件收藏通过 `copySelection → componentSnapshot → updateComponents` 保存独立文档。插入时重新分配对象和编组编号，并重接内部连接；单独收藏的连线转为普通箭头。图层不透明度合入对象外观，组件限制为 30 个、总计 8 MB。组件属于当前浏览器的本地资源，需要迁移时可插入工程再下载文件。

页面副本共享不可变的图元快照，后续编辑创建新的对象数据，从而保持页面独立，同时避免立即复制嵌入图片。操作复用已有撤销历史和工程格式。

界面采用灰白工作台、深绿选中态、紧凑工具栏和清楚的分隔线。右栏拆成属性、图层和组件，数字输入对齐排列；收起右栏可以扩大画布，手机宽度默认收起。组件库、缩略图、导出和协作按需加载，首屏 JS 与 CSS 的构建 gzip 合计约 203 kB，上一版约 198 kB，本轮无新增依赖。

验证：68 项自动测试及生产构建通过。Edge 浏览器覆盖精确尺寸与旋转、外观复制及撤销、搜索定位、收藏与刷新恢复、带连线组件插入、页面副本独立编辑、桌面及 390px 窄屏。原有 SVG 导入与节点编辑、多页 PDF、只读分享、双端协作流程也通过回归。

## 2026-12-06 · 职责整理

`App.tsx` 中的文件生命周期和键盘监听分别移到 `useProjectFiles`、`useEditorShortcuts`，入口保留页面组装。属性栏分出 `AppearancePanel` 和 `TextProperties`。同一个操作通过状态层统一提交，避免菜单和快捷键各自维护一份删除或移动逻辑。

外观复制按照文字、线条、形状、图片分别处理。注释说明颜色映射的原因、绑定连线的移动限制，以及草稿异步写入的先后关系。维护入口和修改流程见 [维护说明](maintenance.md)。

## 提交版验收

从[评审与验收指南](review-guide.md)下载可编辑样例或直接打开内置模板。拖入文件时，界面接收拖放，文件模块按类型调用既有的打开或导入流程。工程先经存取层校验，素材导入则通过状态层写入当前图层，可撤销。该路径复用现有模型和文件格式。

## 首次上传与发布

项目的本地仓库在 `D:\桌面\vbicoding\vectorpad`，已经有 `main` 和提交记录。Git 在电脑上维护这些记录，GitHub 把选定记录同步给团队。到 GitHub 新建一个空白仓库，名称可用 `vectorpad`，并复制 HTTPS 地址。把下方 `YOUR-ACCOUNT` 换成自己的 GitHub 用户名。PowerShell 中先查看目录、提交和远端，再绑定空仓库并推送。[上传本地代码的官方步骤](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github)

```powershell
Set-Location -LiteralPath 'D:\桌面\vbicoding\vectorpad'
git status --short
git log --oneline
git remote -v
git remote add origin https://github.com/YOUR-ACCOUNT/vectorpad.git
git push -u origin main
git push origin v0.1.0
```

`origin` 是参赛仓库的简称，`main` 是共享主分支。已有 `origin` 时，先核对地址。下一项功能从 `main` 开 `feat/模块名` 分支，完成后提交并推送该分支。在 GitHub 发起 Pull Request（合并申请），让队友核对实际功能和文件范围后合入。这样每个功能都能对应到负责人、变更和验收记录。[GitHub 合并申请入门](https://docs.github.com/en/pull-requests/get-started/pull-request-quickstart)

公网体验按需启用。进入仓库 **Settings → Pages**，将来源设为 **GitHub Actions**，在 **Actions → 手动发布到 GitHub Pages** 点击 **Run workflow**。部署成功后打开输出的链接，重做一次画图、保存和打开。参赛入口、演示视频和验证步骤统一见 [README](../README.md#参赛材料) 与 [评审与验收指南](review-guide.md)。[Vite 发布说明](https://vite.dev/guide/static-deploy.html#github-pages)
