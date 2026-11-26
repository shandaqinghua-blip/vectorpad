import { connectorPath, detachConnector, isConnector, routingObstacles } from '../core/connectors';
import { labelPosition } from '../core/paths';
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
    {object.binding?.route === 'orthogonal' && <div className="object-actions">
      <button type="button" disabled={(object.binding.waypoints?.length ?? 0) >= 12} onClick={() => {
        useEditor.getState().change('添加连线折点', (doc) => updateObjects(doc, [object.id], (arrow) => {
          if (!isConnector(arrow)) return arrow;
          const path = connectorPath(doc.objects, arrow.binding, routingObstacles(doc.objects, doc.layers));
          const prior = arrow.binding.waypoints ?? [];
          const tail = prior.length ? [prior.at(-1)!, path.at(-1)!] : path;
          const point = labelPosition(tail.flatMap(({ x, y }) => [x, y]));
          return { ...arrow, binding: { ...arrow.binding, waypoints: [...prior, point] } };
        }));
      }}>添加拖动点</button>
      {!!object.binding.waypoints?.length && <button type="button" onClick={() => {
        useEditor.getState().change('恢复自动走线', (doc) => updateObjects(doc, [object.id], (arrow) =>
          isConnector(arrow) ? { ...arrow, binding: { ...arrow.binding, waypoints: undefined } } : arrow));
      }}>恢复自动</button>}
    </div>}
    <div className="object-actions"><button type="button" onClick={() => {
      useEditor.getState().change('解除连接', (doc) => updateObjects(doc, [object.id], (arrow) =>
        isConnector(arrow) ? detachConnector(arrow, doc.objects) : arrow));
    }}>转为普通箭头</button></div>
  </>;
}
