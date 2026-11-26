import { addObjects, deleteObjects, updateObjects } from '../core/doc';
import { isConnector } from '../core/connectors';
import { convertToPath } from '../core/toPath';
import { useEditor } from '../store/editorStore';
import { makePath } from '../tools/drawTool';
import type { BooleanOperation } from '../core/booleanPaths';
import type { PathObject } from '../core/types';

export function PathActions() {
  const doc = useEditor((state) => state.doc);
  const ids = useEditor((state) => state.selection);
  if (!ids.length) return null;
  const objects = ids.map((id) => doc.objects[id]);
  const linked = new Set(Object.values(doc.objects).filter(isConnector).flatMap(({ binding }) => [binding.start.objectId, binding.end.objectId]));
  const convertible = objects.every((object) => !linked.has(object.id) && !object.label && !!convertToPath(object));
  const paths = convertible ? objects.map((object) => convertToPath(object)!) : [];
  const canCombine = paths.length > 1 && paths.every(({ contours, layerId }) =>
    layerId === paths[0].layerId && contours.every(({ closed }) => closed));
  if (!convertible) return null;

  async function combine(operation: BooleanOperation) {
    const editor = useEditor.getState();
    const order = doc.zOrder[paths[0].layerId];
    const selected = new Map(paths.map((path) => [path.id, path]));
    const ordered = order.flatMap((id) => selected.get(id) ?? []);
    const base = ordered[0];
    try {
      const { combinePaths } = await import('../core/booleanPaths');
      if (useEditor.getState().doc !== doc) return;
      const contours = combinePaths(ordered as PathObject[], operation);
      if (!contours.length) { editor.setStatus('这个运算没有得到可见区域'); return; }
      const result = makePath(contours, base.layerId, base.style, '组合路径');
      editor.change('轮廓运算', (current) => addObjects(deleteObjects(current, ids), [result]), [result.id]);
      editor.setTool('nodes');
    } catch (error) { editor.setStatus(error instanceof Error ? error.message : '无法组合路径'); }
  }
  return <section className="panel-section">
    <h3>路径</h3>
    <div className="object-actions">
      {objects.some((object) => object.type !== 'path') && <button onClick={() => {
        const editor = useEditor.getState();
        editor.change('转为路径', (current) => updateObjects(current, ids, (object) => convertToPath(object) ?? object));
        if (ids.length === 1) editor.setTool('nodes');
      }}>转为路径</button>}
      {canCombine && <>
        <button onClick={() => void combine('union')}>合并</button>
        <button onClick={() => void combine('intersection')}>交集</button>
        <button title="从最底层图形扣除其他图形" onClick={() => void combine('difference')}>差集</button>
      </>}
    </div>
    {objects.length === 1 && objects[0].type === 'path' && <p className="muted">用「节点」工具拖动路径节点。双击节点切换直线／曲线，再拖动曲线控制点。</p>}
  </section>;
}
