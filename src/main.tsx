import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';

// 浏览器只负责装载入口，编辑状态由工作台和核心模块维护。
createRoot(document.getElementById('root')!).render(<App />);
