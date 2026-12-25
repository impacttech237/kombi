import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { SWRConfig } from 'swr';
import { Toaster } from 'sonner';
import { App } from './App.js';
import { ErreurApi } from './lib/api.js';
import { chargerCache, fournisseur } from './lib/donnees.js';
import { appliquerTheme } from './lib/theme.js';
import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/dm-sans';
import './theme.css';

appliquerTheme();
void chargerCache().then(() => {
  createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <SWRConfig value={{
        provider: fournisseur, keepPreviousData: false, dedupingInterval: 1500, focusThrottleInterval: 20_000,
        shouldRetryOnError: (e) => !(e instanceof ErreurApi) || (e.reessayable && e.statut !== 0 && e.statut !== 401), errorRetryCount: 3,
      }}>
        <BrowserRouter><App /></BrowserRouter>
        <Toaster position="top-center" toastOptions={{ className: 'k-toast' }} />
      </SWRConfig>
    </React.StrictMode>,
  );
});
