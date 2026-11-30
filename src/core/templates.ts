import { addObjects, createDoc, makeId } from './doc';
import { makeConnector } from './connectors';
import { DEFAULT_STYLE } from './types';
import type { Canvas, DrawObject, ShapeVariant } from './types';
import { objectBase } from '../tools/drawTool';

export const TEMPLATES = { blank: '空白画布', login: '学生登录流程', team: '项目组织结构' } as const;
export type Template = keyof typeof TEMPLATES;

export function templateDoc(template: Exclude<Template, 'blank'>, name: string, canvas: Canvas) {
  const doc = createDoc(name, canvas);
  const layer = doc.layers[0].id;
  const w = Math.min(200, canvas.width * 0.25), h = Math.min(66, canvas.height * 0.14);
  function node(label: string, x: number, y: number, variant?: ShapeVariant): DrawObject {
    const style = { ...DEFAULT_STYLE, fill: variant === 'diamond' ? '#F5E8CF' : label === '显示错误' ? '#F3E1DD' : variant === 'terminator' ? '#D3E7DC' : DEFAULT_STYLE.fill };
    return { ...objectBase(layer, label, { x: canvas.width * x - w / 2, y: canvas.height * y - h / 2 }, style, makeId()),
      type: 'rect', w, h, cornerRadius: 5, label, variant };
  }
  const nodes = template === 'login' ? [
    node('开始登录', 0.50, 0.13, 'terminator'),
    node('输入账号和密码', 0.50, 0.34, 'parallelogram'),
    node('验证通过？', 0.50, 0.57, 'diamond'),
    node('进入学生首页', 0.50, 0.82, 'terminator'),
    node('显示错误', 0.81, 0.57),
  ] : [
    node('项目负责人', 0.50, 0.16),
    node('前端开发', 0.25, 0.48),
    node('后端开发', 0.50, 0.48),
    node('测试与演示', 0.75, 0.48),
    node('验收交付', 0.50, 0.82, 'terminator'),
  ];
  const seeded = addObjects(doc, nodes);
  function join(from: number, to: number, label?: string, side: 'bottom' | 'right' | 'top' = 'bottom', target: 'top' | 'left' | 'right' = 'top') {
    return { ...makeConnector(seeded.objects, { start: { objectId: nodes[from].id, side }, end: { objectId: nodes[to].id, side: target },
      route: 'orthogonal' }, layer, makeId(), DEFAULT_STYLE), label };
  }
  const edges = template === 'login' ? [join(0, 1), join(1, 2), join(2, 3, '是'), join(2, 4, '否', 'right', 'left'), join(4, 1, undefined, 'top', 'right')] :
    [join(0, 1), join(0, 2), join(0, 3), join(1, 4), join(2, 4), join(3, 4)];
  return addObjects(seeded, edges);
}
