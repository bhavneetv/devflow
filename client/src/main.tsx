import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import './index.css';
import './styles/auth.css';

// Disallow scientific notation characters ('e', 'E', '+') across all number inputs
if (typeof document !== 'undefined') {
  document.addEventListener(
    'keydown',
    (e) => {
      const target = e.target as HTMLInputElement | null;
      if (target && target.tagName === 'INPUT' && target.type === 'number') {
        if (e.key === 'e' || e.key === 'E' || e.key === '+') {
          e.preventDefault();
        }
      }
    },
    true
  );

  document.addEventListener(
    'paste',
    (e) => {
      const target = e.target as HTMLInputElement | null;
      if (target && target.tagName === 'INPUT' && target.type === 'number') {
        const pasted = e.clipboardData?.getData('text') || '';
        if (/[eE+]/.test(pasted)) {
          e.preventDefault();
        }
      }
    },
    true
  );
}

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
