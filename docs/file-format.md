# 工程文件格式

`.vproj.json` 保存画布的编辑数据。它包含图形、文字、样式和变换，所以在另一个浏览器里打开仍可以逐个编辑。界面将文档交给 `io/projectFile.ts` 校验并序列化；重新打开时也由这里校验，再交给状态层恢复。Git 中的 JSON 差异可以用来检查文字或位置的修改。

| 字段 | 含义 |
| --- | --- |
| `version` | 当前保存版本为 `3`，兼容读取 `1` 和 `2` |
| `id`、`name` | 文档标识和显示名称 |
| `canvas` | 宽、高、背景。宽高为 200–4000 个画布单位 |
| `layers` | 从底到顶的图层，含显隐、锁定和不透明度 |
| `objects` | 以图元 ID 为键的对象表，保存类型、位置、几何形状和样式 |
| `zOrder` | 每个图层包含的对象 ID，从底到顶排列 |
| `page` | 可选。记录当前页编号和名称、页面顺序，以及其余页面的完整内容 |
| `createdAt`、`updatedAt` | ISO 8601 时间字符串，方便显示草稿日期 |

工程文件只保存作品数据。选中项、视图缩放、剪贴板和撤销历史属于编辑器临时状态，不随文件保存。本地组件库另存在浏览器 IndexedDB 中。

下方是一个空白文档，可保存为 `.vproj.json` 并在工具中打开。

```json
{
  "version": 3,
  "id": "vprj-r01",
  "name": "课堂流程示意图",
  "canvas": { "width": 1280, "height": 720, "background": "#FFFFFF" },
  "layers": [{ "id": "layer1", "name": "图层 1", "visible": true, "locked": false, "opacity": 1 }],
  "objects": {},
  "zOrder": { "layer1": [] },
  "createdAt": "2026-11-20T00:00:00.000Z",
  "updatedAt": "2026-11-20T00:00:00.000Z"
}
```

图元可带有 `groupId`。共享编号的成员属于同一图层，且一组至少含两个图元。连线是带有 `binding` 的箭头，`binding.start` 和 `binding.end` 各包含 `objectId` 与 `side`。两端引用不同的矩形或椭圆，方向取 `top`、`right`、`bottom` 或 `left`。可选的 `binding.route` 为 `straight` 或 `orthogonal`，省略时采用直线。直角连接线的 `binding.waypoints` 可保存最多 12 个画布坐标。编辑器和 SVG 导出根据节点当前变换计算端点和路径。

矩形通过可选的 `variant` 区分判断菱形、输入输出、开始／结束和泳道。形状和箭头的 `label` 会随对象移动。路径以 `contours` 保存各条轮廓，`closed` 表示是否闭合，节点的 `incoming` 和 `outgoing` 保存曲线的两个控制方向。`fillRule` 可指定 `evenodd` 或 `nonzero`，省略时使用 `evenodd`。位图以受限长度的 PNG、JPEG 或 WebP 数据地址保存在 `src` 字段。

一个对象在所属图层的 `zOrder` 中出现一次。导入时检查版本、尺寸、类型、图层、连线端点和编组关系。校验失败时画板继续显示原文档。`projectFile.ts` 负责迁移旧版，打开版本 `1` 时保留普通图元与样式，版本 `2` 还会保留连线和编组。下一次保存生成版本 `3` 文件。
