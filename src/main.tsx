import { createRoot } from 'react-dom/client';
import './styles.css';

// 浏览器只负责装载入口，编辑状态由工作台和核心模块维护。
const root = createRoot(document.getElementById('root')!);
const code = new URLSearchParams(location.hash.slice(1)).get('view');
if (code !== null) void import('./components/SharedView').then(({ SharedView }) => root.render(<SharedView code={code} />));
else void import('./App').then(({ App }) => root.render(<App />));
