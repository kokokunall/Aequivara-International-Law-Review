import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);
(window as unknown as { __JNLR_MOUNTED__?: boolean }).__JNLR_MOUNTED__ = true;
