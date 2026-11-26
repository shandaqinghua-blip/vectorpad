import { detachConnector, isConnector } from '../core/connectors';
import { updateObjects } from '../core/doc';
import type { ArrowObject } from '../core/types';
import { useEditor } from '../store/editorStore';

export function ConnectorFields({ object }: { object: ArrowObject }) {
  return <>
    <label className="field-row"><span>走线方式</span><select aria-label="走线方式" value={object.binding?.route ?? 'straight'} onChange={(event) => {
      const route = event.target.value === 'orthogonal' ? 'orthogonal' : 'straight';
      useEditor.getState().change('更改走线方式', (doc) => updateObjects(doc, [object.id], (arrow) =>
        isConnector(arrow) ? { ...arrow, binding: { ...arrow.binding, route } } : arrow));
    }}><option value="straight">直线</option><option value="orthogonal">直角折线</option></select></label>
    <div className="object-actions"><button type="button" onClick={() => {
      useEditor.getState().change('解除连接', (doc) => updateObjects(doc, [object.id], (arrow) =>
        isConnector(arrow) ? detachConnector(arrow, doc.objects) : arrow));
    }}>转为普通箭头</button></div>
  </>;
}
