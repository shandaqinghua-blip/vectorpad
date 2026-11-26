import type { Doc, DrawObject, ImageObject } from '../core/types';
import { makeId } from '../core/doc';
import { MAX_IMAGE_DATA } from './projectFile';
import { objectBase } from '../tools/drawTool';

const rasterTypes = /\.(png|jpe?g|webp)$/i;

export async function importAsset(file: File, doc: Doc, layer: string): Promise<{ objects: DrawObject[]; warning?: string }> {
  if (file.size > 12 * 1024 * 1024) throw new Error('素材最大 12 MB。');
  if (/\.svg$/i.test(file.name)) {
    if (file.size > 1024 * 1024) throw new Error('可编辑 SVG 最大 1 MB。');
    const { importSvg } = await import('./importSvg');
    return importSvg(await file.text(), doc, layer);
  }
  if (!rasterTypes.test(file.name)) throw new Error('请选择 PNG、JPEG、WebP 或 SVG。');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const size = document.createElement('canvas');
    const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
    size.width = Math.max(1, Math.round(image.naturalWidth * scale));
    size.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = size.getContext('2d');
    if (!context) throw new Error('浏览器无法读取图片。');
    context.drawImage(image, 0, 0, size.width, size.height);
    let data = size.toDataURL('image/webp', 0.9);
    if (data.length > MAX_IMAGE_DATA) data = size.toDataURL('image/webp', 0.72);
    if (data.length > MAX_IMAGE_DATA) throw new Error('图片压缩后仍过大，请缩小尺寸后再试。');
    const fit = Math.min(1, doc.canvas.width * 0.8 / size.width, doc.canvas.height * 0.8 / size.height);
    const w = size.width * fit, h = size.height * fit;
    const at = { x: (doc.canvas.width - w) / 2, y: (doc.canvas.height - h) / 2 };
    const object: ImageObject = { ...objectBase(layer, file.name.slice(0, 120), at, {
      stroke: null, fill: null, strokeWidth: 0, opacity: 1, dash: null,
    }, makeId()), type: 'image', w, h, src: data };
    return { objects: [object] };
  } finally { URL.revokeObjectURL(url); }
}
