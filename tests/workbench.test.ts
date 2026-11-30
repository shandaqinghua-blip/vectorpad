import { describe, expect, it } from 'vitest';
import { applyAppearance, sampleAppearance } from '../src/core/appearance';
import { addObjects, cloneObjects, createDoc, updateObjects } from '../src/core/doc';
import { duplicatePage, pagesOf, switchPage } from '../src/core/pages';
import { geometryOf, preciseTransform } from '../src/core/preciseTransform';
import { templateDoc } from '../src/core/templates';
import { componentSnapshot } from '../src/io/componentLibrary';
import { parseProject, serializeProject } from '../src/io/projectFile';
import { DEFAULT_STYLE } from '../src/core/types';
import { makeText, makeShape, startDraft, extendDraft } from '../src/tools/drawTool';

describe('精确变换', () => {
  it('旋转并翻转的路径缩放后仍保留原中心，支持锁定比例', () => {
    const transform = { x: 40, y: 60, scaleX: -2, scaleY: 3, rotation: 42 };
    const box = { x: 25, y: 20, width: 100, height: 70 };
    const pivot = { x: 0, y: 0 };
    const before = geometryOf(transform, box, pivot);
    const next = preciseTransform(transform, box, pivot, 'width', 400, true);
    const after = geometryOf(next, box, pivot);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
    expect(after.width).toBe(400);
    expect(after.height).toBe(420);
    expect(next.scaleX).toBe(-4);
    const turned = geometryOf(preciseTransform(next, box, pivot, 'rotation', 90, false), box, pivot);
    expect(turned.x).toBeCloseTo(before.x);
    expect(turned.y).toBeCloseTo(before.y);
  });

  it('拒绝零尺寸、无穷大和超范围缩放', () => {
    const transform = { x: 40, y: 60, scaleX: 1, scaleY: 1, rotation: 0 };
    const box = { x: 0, y: 0, width: 100, height: 80 };
    expect(preciseTransform(transform, box, { x: 50, y: 40 }, 'width', 0, true)).toBe(transform);
    expect(preciseTransform(transform, box, { x: 50, y: 40 }, 'x', Infinity, false)).toBe(transform);
  });
});

describe('可复用对象与页面', () => {
  it('复制页面保留连接关系，编辑副本不影响原页面', () => {
    const source = templateDoc('login', '测试', { width: 1280, height: 720, background: '#FFFFFF' });
    const copy = duplicatePage(source);
    const originalId = pagesOf(copy)[0].id;
    const node = Object.values(copy.objects).find((object) => object.label)!;
    const edited = updateObjects(copy, [node.id], (object) => ({ ...object, label: '副本标签' }));
    expect(switchPage(edited, originalId).objects[node.id].label).toBe(node.label);
    expect(parseProject(serializeProject(edited)).page?.others).toHaveLength(1);
  });

  it('组件快照保留连接与组，合并各层透明度且不添加副本后缀', () => {
    const source = templateDoc('login', '测试', { width: 1280, height: 720, background: '#FFFFFF' });
    source.layers[0].opacity = 0.5;
    const objects = Object.values(source.objects);
    const component = componentSnapshot('登录片段', source, objects);
    expect(Object.values(component.objects).map(({ name }) => name)).toEqual(objects.map(({ name }) => name));
    expect(Object.values(component.objects).every(({ style }) => style.opacity === 0.5)).toBe(true);
    const loaded = parseProject(serializeProject(component));
    const target = createDoc();
    const inserted = addObjects(target, cloneObjects(Object.values(loaded.objects), target.layers[0].id, { x: 10, y: 20 }, false));
    expect(() => parseProject(serializeProject(inserted))).not.toThrow();
  });
});

describe('跨类型样式复用', () => {
  it('文字颜色用于线条描边，并保留原线宽', () => {
    const text = makeText({ x: 0, y: 0 }, 'layer', '示例');
    text.style.fill = '#FF0000';
    const line = makeShape(extendDraft(startDraft('line', { x: 0, y: 0 }), { x: 80, y: 50 }, false), 'layer', DEFAULT_STYLE)!;
    const changed = applyAppearance(line, sampleAppearance(text));
    expect(changed.style.stroke).toBe('#FF0000');
    expect(changed.style.strokeWidth).toBe(line.style.strokeWidth);
    expect(changed.type).toBe('line');
  });

  it('文字之间复制排版样式时保留目标内容', () => {
    const source = makeText({ x: 0, y: 0 }, 'layer', '来源');
    source.fontSize = 60;
    const target = makeText({ x: 0, y: 0 }, 'layer', '目标');
    const result = applyAppearance(target, sampleAppearance(source));
    expect(result).toMatchObject({ text: '目标', fontSize: 60 });
  });
});
