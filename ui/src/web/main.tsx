import { createRoot } from 'react-dom/client';
import './web.css';
import { App } from './App';
import { paintTheme } from './share';

// Light and dark follow the system. The floating window follows too.
paintTheme();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paintTheme);

createRoot(document.getElementById('root')!).render(<App />);
