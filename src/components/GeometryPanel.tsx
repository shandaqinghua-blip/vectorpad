import { useState } from 'react';
import { updateObjects } from '../core/doc';
import { isConnector } from '../core/connectors';
import { geometryOf, preciseTransform } from '../core/preciseTransform';
import type { Geometry } from '../core/preciseTransform';
import type { DrawObject } from '../core/types';
import { useEditor } from '../store/editorStore';
import { localBounds, nodePlacement } from './drawingMetrics';
import { Icon } from './Icon';
import { NumberField } from './NumberField';

const fields = [
  ['x', '中心 X', 'px'], ['y', '中心 Y', 'px'], ['width', '宽度', 'px'], ['height', '高度', 'px'], ['rotation', '旋转', '°'],
] as const;

function frame(object: DrawObject) {
  const box = localBounds(object);
  const { offsetX, offsetY } = nodePlacement(object, box);
  return { box, pivot: { x: offsetX, y: offsetY } };
}

export function GeometryPanel({ object }: { object: DrawObject }) {
  const [locked, setLocked] = useState(false);
  const { box, pivot } = frame(object);
  const values = geometryOf(object.transform, box, pivot);

  function commit(field: keyof Geometry, value: number) {
    useEditor.getState().change('精确变换', (doc) => updateObjects(doc, [object.id], (current) => {
      if (isConnector(current)) return current;
      const { box: bounds, pivot: origin } = frame(current);
      const transform = preciseTransform(current.transform, bounds, origin, field, value, locked);
      return transform === current.transform ? current : { ...current, transform };
    }));
  }

  return <section className="panel-section geometry-panel">
    <div className="section-heading"><h3>位置与尺寸</h3>
      <button type="button" className="icon-button" aria-label="锁定宽高比例" aria-pressed={locked} title="锁定宽高比例"
        onClick={() => setLocked(!locked)}><Icon name={locked ? 'lock' : 'unlock'} size={16} /></button>
    </div>
    <div className="metric-grid">{fields.map(([field, label, unit]) => <NumberField key={field} label={label} unit={unit}
      value={values[field]} disabled={(field === 'width' || field === 'height') && values[field] < 0.000001}
      onCommit={(value) => commit(field, value)} />)}</div>
  </section>;
}
