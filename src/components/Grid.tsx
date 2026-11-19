import { Shape } from './konva';

export function Grid({ width, height, zoom }: { width: number; height: number; zoom: number }) {
  return <Shape listening={false} stroke="#E7EAEF" strokeWidth={0.7 / zoom} sceneFunc={(context, shape) => {
    // 网格间距是画布单位。低倍时跳过细线，避免相邻线叠成一片灰。
    const stride = zoom < 0.35 ? 32 : 8;
    context.beginPath();
    for (let x = stride; x < width; x += stride) { context.moveTo(x, 0); context.lineTo(x, height); }
    for (let y = stride; y < height; y += stride) { context.moveTo(0, y); context.lineTo(width, y); }
    context.strokeShape(shape);
  }} />;
}
