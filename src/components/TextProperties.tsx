import { updateObjects } from '../core/doc';
import { FONT_FAMILIES } from '../core/types';
import type { TextFormat, TextObject } from '../core/types';
import { useEditor } from '../store/editorStore';

export function TextProperties({ text }: { text: TextObject }) {
  function applyText(patch: Partial<TextFormat>) {
    const { selection, change } = useEditor.getState();
    // 混合选择时只更新文字，形状不会意外获得字体字段。
    change('更新文字格式', (doc) => updateObjects(doc, selection, (object) =>
      object.type === 'text' ? { ...object, ...patch } : object));
  }

  return (
    <section className="panel-section">
      <h3>排版</h3>
      <label className="field-row"><span>字体</span><select aria-label="字体" value={text.fontFamily} onChange={(event) => applyText({ fontFamily: event.target.value })}>
        {!FONT_FAMILIES.some(([family]) => family === text.fontFamily) && <option>{text.fontFamily}</option>}
        {FONT_FAMILIES.map(([family, name]) => <option key={family} value={family}>{name}</option>)}
      </select></label>
      <label className="field-row"><span>字号</span><input type="number" min="6" max="200" value={text.fontSize} onChange={(event) => {
        const value = event.target.valueAsNumber; if (value >= 6 && value <= 200) applyText({ fontSize: value });
      }} /></label>
      <label className="field-row"><span>字重</span><select aria-label="字重" value={text.fontWeight} onChange={(event) => applyText({ fontWeight: Number(event.target.value) as TextFormat['fontWeight'] })}>
        <option value="400">常规</option><option value="600">半粗</option><option value="700">粗体</option>
      </select></label>
      <label className="field-row"><span>对齐</span><select aria-label="对齐" value={text.align} onChange={(event) => applyText({ align: event.target.value as TextFormat['align'] })}>
        <option value="left">左对齐</option><option value="center">居中</option><option value="right">右对齐</option>
      </select></label>
      <label className="field-row"><span>行高</span><input type="number" min="1" max="2" step="0.1" value={text.lineHeight} onChange={(event) => {
        const value = event.target.valueAsNumber; if (value >= 1 && value <= 2) applyText({ lineHeight: value });
      }} /></label>
    </section>
  );
}
