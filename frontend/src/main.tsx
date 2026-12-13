import '@fontsource-variable/onest';
import '@fontsource-variable/jetbrains-mono';
import '@fontsource/pt-serif/400.css';
import '@fontsource/pt-serif/400-italic.css';
import '@fontsource/pt-serif/700.css';
import './app/styles/global.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { saveUser, tokenStore } from './entities/session/session';
import { initApi } from './shared/api';
import { createHttpApi } from './shared/api/httpApi';
import { isDemo } from './shared/config/env';

async function start() {
  if (isDemo) {
    const { DemoOffice } = await import('./app/demo/demoOffice');
    initApi(new DemoOffice());
  } else {
    initApi(
      createHttpApi(tokenStore, () => {
        // The token expired: drop it and start over at the login page.
        tokenStore.set(null);
        saveUser(null);
        window.location.hash = '#/login';
        window.location.reload();
      }),
    );
  }
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

start();
