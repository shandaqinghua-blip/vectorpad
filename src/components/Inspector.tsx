import { lazy, Suspense, useState } from 'react';
import { isConnector } from '../core/connectors';
import { useEditor } from '../store/editorStore';
import { Icon } from './Icon';
import { GeometryPanel } from './GeometryPanel';
import { ObjectOutline, objectTitle } from './ObjectOutline';
import { CanvasSettings } from './CanvasSettings';
import { LayerPanel } from './LayerPanel';
import { ArrangePanel } from './ArrangePanel';
import { AppearancePanel } from './AppearancePanel';
import { TextProperties } from './TextProperties';
import { LayoutActions } from './LayoutActions';
import { PathActions } from './PathActions';

function Properties() {
  const doc = useEditor((state) => state.doc);
  const ids = useEditor((state) => state.selection);
  const displayed = ids.length ? doc.objects[ids[0]] : null;
  const single = ids.length === 1 ? displayed : null;

  return <>
    {displayed ? <div className="inspector-header">
      <Icon name={isConnector(displayed) ? 'connector' : displayed.type} size={16} />
      <h2 title={single ? objectTitle(single) : undefined}>{single ? objectTitle(single) : ids.length + ' 个对象'}</h2>
    </div> : <CanvasSettings />}
    {single && !isConnector(single) && <GeometryPanel key={single.id} object={single} />}
    <AppearancePanel />
    {displayed?.type === 'text' && <TextProperties text={displayed} />}
    <ArrangePanel />
    <LayoutActions />
    <PathActions />
  </>;
}

const ComponentLibrary = lazy(() => import('./ComponentLibrary'));
const tabs = [['properties', '属性'], ['layers', '图层'], ['library', '组件']] as const;
type Tab = typeof tabs[number][0];

export function Inspector({ open }: { open: boolean }) {
  const [tab, setTab] = useState<Tab>('properties');
  return <aside className="inspector" id="editor-inspector" aria-label="属性面板" hidden={!open}>
    <nav className="dock-tabs" aria-label="侧栏面板">
      {tabs.map(([id, label]) => <button type="button" key={id} aria-pressed={tab === id}
        onClick={() => setTab(id)}>{label}</button>)}
    </nav>
    <div className="dock-body" key={tab}>
      {tab === 'properties' && <Properties />}
      {tab === 'layers' && <><LayerPanel /><ObjectOutline /></>}
      {tab === 'library' && <Suspense fallback={<p className="dock-loading">正在读取组件…</p>}><ComponentLibrary /></Suspense>}
    </div>
  </aside>;
}
