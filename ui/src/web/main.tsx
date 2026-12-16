import { createRoot } from 'react-dom/client';
import './web.css';
import { App } from './App';

// Spotter has one look, deep pine. index.html carries the class, and the
// floating window gets it in share.tsx.
createRoot(document.getElementById('root')!).render(<App />);
