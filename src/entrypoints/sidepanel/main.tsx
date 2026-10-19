import React from 'react';
import ReactDOM from 'react-dom/client';
import '@/assets/app.css';
import { followTheme } from '@/lib/theme';
import App from './Shell';

followTheme(document.documentElement);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
