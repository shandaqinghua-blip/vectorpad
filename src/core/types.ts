export type Vec2 = { x: number; y: number };
export type Transform = Vec2 & { rotation: number; scaleX: number; scaleY: number };
export type ObjectStyle = {
  stroke: string | null;
  strokeWidth: number;
  fill: string | null;
  opacity: number;
  dash: number[] | null;
};

type BaseObject = {
  id: string;
  name: string;
  layerId: string;
  transform: Transform;
  style: ObjectStyle;
  visible: boolean;
  locked: boolean;
};

export type TextFormat = {
  fontSize: number;
  fontFamily: string;
  fontWeight: 400 | 600 | 700;
  align: 'left' | 'center' | 'right';
  lineHeight: number;
};

export type TextObject = BaseObject & TextFormat & { type: 'text'; text: string };
export type DrawObject =
  | (BaseObject & { type: 'rect'; w: number; h: number; cornerRadius: number })
  | (BaseObject & { type: 'ellipse'; rx: number; ry: number })
  | (BaseObject & { type: 'line'; points: number[] })
  | (BaseObject & { type: 'arrow'; points: number[]; headSize: number })
  | (BaseObject & { type: 'freehand'; points: number[]; tension: number })
  | TextObject;

export type Layer = { id: string; name: string; visible: boolean; locked: boolean; opacity: number };
export type Canvas = { width: number; height: number; background: string };
export type Doc = {
  version: 1;
  id: string;
  name: string;
  canvas: Canvas;
  layers: Layer[];
  objects: Record<string, DrawObject>;
  zOrder: Record<string, string[]>;
  createdAt: string;
  updatedAt: string;
};

export const FONT_FAMILIES = [
  ['system-ui', '系统无衬线'], ['Georgia', 'Georgia'], ['Times New Roman', 'Times New Roman'],
  ['Courier New', 'Courier New'], ['SimSun', '宋体'],
] as const;

export const DEFAULT_TEXT: TextFormat = {
  fontSize: 28, fontFamily: 'system-ui', fontWeight: 400, align: 'left', lineHeight: 1.2,
};

export const DEFAULT_STYLE: ObjectStyle = {
  stroke: '#2563EB', strokeWidth: 2, fill: '#DBEAFE', opacity: 1, dash: null,
};
