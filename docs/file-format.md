# 工程文件格式

`.vproj.json` 保存画布的编辑数据。它包含图形、文字、样式和变换，所以在另一个浏览器里打开仍可以逐个编辑。把同一份工程存进 Git 时，可以查看这次是改了文字还是移动了图形。

| 字段 | 含义 |
| --- | --- |
| `version` | 当前保存版本为 `2`，兼容读取 `1` |
| `id`、`name` | 文档标识和显示名称 |
| `canvas` | 宽、高、背景。宽高为 200–4000 个画布单位 |
| `layers` | 从底到顶的图层，含显隐、锁定和不透明度 |
| `objects` | 以图元 ID 为键的对象表，保存类型、位置、几何形状和样式 |
| `zOrder` | 每个图层包含的对象 ID，从底到顶排列 |
| `createdAt`、`updatedAt` | ISO 8601 时间字符串，方便显示草稿日期 |

下方是一个空白文档，可保存为 `.vproj.json` 并在工具中打开。

```json
{
  "version": 2,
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

图元可带有 `groupId`。共享编号的成员属于同一图层，且一组至少含两个图元。连线是带有 `binding` 的箭头，`binding.start` 和 `binding.end` 各包含 `objectId` 与 `side`。两端引用不同的矩形或椭圆，方向取 `top`、`right`、`bottom` 或 `left`。可选的 `binding.route` 为 `straight` 或 `orthogonal`，省略时采用直线。编辑器和 SVG 导出根据节点当前变换计算端点和路径。

一个对象在所属图层的 `zOrder` 中出现一次。导入时检查版本、尺寸、类型、图层、连线端点和编组关系。校验失败时画板继续显示原文档。`projectFile.ts` 负责迁移旧版，打开版本 `1` 时保留普通图元与样式，下一次保存生成版本 `2` 文件。
