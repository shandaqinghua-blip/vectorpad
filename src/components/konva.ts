// 标准构建包含许多首版用不到的图元和滤镜，显式注册实际使用的组件以缩短首屏加载。
import 'konva/lib/shapes/Arrow.js';
import 'konva/lib/shapes/Circle.js';
import 'konva/lib/shapes/Ellipse.js';
import 'konva/lib/shapes/Line.js';
import 'konva/lib/shapes/Image.js';
import 'konva/lib/shapes/Path.js';
import 'konva/lib/shapes/Rect.js';
import 'konva/lib/shapes/Text.js';
import 'konva/lib/shapes/Transformer.js';

export { Arrow, Circle, Ellipse, Group, Image, Layer, Line, Path, Rect, Shape, Stage, Text, Transformer } from 'react-konva/lib/ReactKonvaCore.js';
