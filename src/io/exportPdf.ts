type Page = { svg: string; width: number; height: number };
const encode = (text: string) => new TextEncoder().encode(text);

async function raster(page: Page) {
  const source = URL.createObjectURL(new Blob([page.svg], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const image = new Image();
    image.src = source;
    await image.decode();
    const limit = Math.min(2, 2400 / Math.max(page.width, page.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(page.width * limit));
    canvas.height = Math.max(1, Math.round(page.height * limit));
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('无法生成 PDF 页面。');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const jpeg = await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => {
      if (blob) resolve(blob); else reject(new Error('无法渲染 PDF 页面。'));
    }, 'image/jpeg', 0.92));
    return { jpeg, width: canvas.width, height: canvas.height };
  } finally { URL.revokeObjectURL(source); }
}

export async function exportPdf(pages: Page[]): Promise<Blob> {
  const parts: BlobPart[] = [];
  const offsets = [0];
  let length = 0;
  function append(value: string | Blob) {
    const payload = typeof value === 'string' ? encode(value) : value;
    parts.push(payload);
    length += ArrayBuffer.isView(payload) ? payload.byteLength : payload.size;
  }
  function object(id: number, body: string, stream?: Blob) {
    offsets[id] = length;
    append(`${id} 0 obj\n${body}\n`);
    if (stream) { append('stream\n'); append(stream); append('\nendstream\n'); }
    append('endobj\n');
  }

  append('%PDF-1.4\n');
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, index) => `${3 + index * 3} 0 R`).join(' ')}] >>`);
  for (const [index, page] of pages.entries()) {
    const id = 3 + index * 3;
    const { jpeg, width, height } = await raster(page);
    const w = Math.round(page.width * 75) / 100, h = Math.round(page.height * 75) / 100;
    object(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Artwork ${id + 1} 0 R >> >> /Contents ${id + 2} 0 R >>`);
    object(id + 1, `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.size} >>`, jpeg);
    const draw = new Blob([`q\n${w} 0 0 ${h} 0 0 cm\n/Artwork Do\nQ\n`]);
    object(id + 2, `<< /Length ${draw.size} >>`, draw);
  }
  const start = length;
  append(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (const offset of offsets.slice(1)) append(`${String(offset).padStart(10, '0')} 00000 n \n`);
  append(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}
