import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './ui/theme/global.css';
import { App } from './App';
import { startAppUpdates } from './app/appUpdate';
import { applyTheme } from './ui/theme/tokens';

applyTheme();
startAppUpdates();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
