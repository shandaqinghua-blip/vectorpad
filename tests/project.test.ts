import { describe, expect, it } from 'vitest';
import { addObjects, createDoc } from '../src/core/doc';
import { DEFAULT_STYLE } from '../src/core/types';
import { exportSvg } from '../src/io/exportSvg';
import { parseProject, serializeProject } from '../src/io/projectFile';
import { extendDraft, makeShape, makeText, startDraft } from '../src/tools/drawTool';

function fixture() {
  const doc = createDoc('流程 & 演示');
  const layer = doc.layers[0].id;
  const rect = makeShape(extendDraft(startDraft('rect', { x: 10, y: 20 }), { x: 110, y: 60 }, false), layer, DEFAULT_STYLE)!;
  rect.transform = { ...rect.transform, rotation: 30, scaleX: 2, scaleY: 0.5 };
  const label = makeText({ x: 86, y: 42 }, layer, '图形 & <文字>\n第二行');
  return { doc: addObjects(doc, [rect, label]), layer, rect, label };
}

describe('项目 JSON', () => {
  it('写入、读取后文档所有字段均一致', () => {
    const { doc } = fixture();
    expect(parseProject(serializeProject(doc))).toEqual(doc);
  });
  it('解释损坏的 JSON', () => expect(() => parseProject('{?')).toThrow('有效的 JSON'));
  it('明确拒绝未知版本', () => expect(() => parseProject(JSON.stringify({ ...fixture().doc, version: 4 }))).toThrow('当前可打开版本 1、2 和 3'));
  it('拒绝缺失的对象引用', () => {
    const { doc, layer } = fixture();
    expect(() => parseProject(JSON.stringify({ ...doc, zOrder: { [layer]: [...doc.zOrder[layer], 'missing'] } }))).toThrow('缺失或重复');
  });
  it('拒绝重复的对象顺序引用', () => {
    const { doc, layer, rect } = fixture();
    expect(() => parseProject(JSON.stringify({ ...doc, zOrder: { [layer]: [...doc.zOrder[layer], rect.id] } }))).toThrow('缺失或重复');
  });
  it('拒绝无法表示或归属的对象', () => {
    const { doc, rect } = fixture();
    const broken = { ...doc, objects: { ...doc.objects, [rect.id]: { ...rect, transform: { ...rect.transform, scaleX: 0 } } } };
    expect(() => parseProject(JSON.stringify(broken))).toThrow('图层归属无效');
  });
});

describe('矢量导出', () => {
  it('保留可编辑文字和转义后的两行内容', () => {
    const { svg, count } = exportSvg(fixture().doc);
    expect(count).toBe(2);
    expect(svg).toContain('<text ');
    expect(svg).toContain('图形 &amp; &lt;文字&gt;');
    expect(svg.match(/<tspan/g)).toHaveLength(2);
    expect(svg).not.toContain('<image');
  });
  it('矩形围绕缩放后中心旋转', () => {
    expect(exportSvg(fixture().doc).svg).toContain('translate(110 30) rotate(30) scale(2 0.5) translate(-50 -20)');
  });
  it('跳过隐藏图层和透明背景', () => {
    const { doc } = fixture();
    const result = exportSvg({ ...doc, layers: [{ ...doc.layers[0], visible: false }] }, undefined, true);
    expect(result.count).toBe(0);
    expect(result.svg).not.toContain('<rect');
  });
});
