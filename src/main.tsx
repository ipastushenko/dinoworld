import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from '@/App';
import { startEarlyFrameCheck } from '@/game/gpuCheck';
import '@/styles/global.css';
import '@/styles/wood.css';
import '@/styles/hud.css';
import '@/styles/windows.css';
import '@/styles/puzzles.css';
import '@/styles/uiVines.css';

const root = document.getElementById('root');
if (!root) throw new Error('Root element #root not found');

// Is the graphics card drawing? Checked on the start screen, before the world loads.
startEarlyFrameCheck();

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
