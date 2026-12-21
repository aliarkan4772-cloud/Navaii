import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    try {
      registerSW({
        immediate: false,
        onNeedReload() {
          // Avoid forced reload loops inside embedded frames
        },
        onRegisterError(err) {
          console.warn('PWA service worker registration skipped:', err);
        },
      });
    } catch (err) {
      console.warn('PWA registration error:', err);
    }
  } else {
    // Clean up any stale dev service workers and caches that could serve outdated modules
    navigator.serviceWorker
      .getRegistrations()
      .then((registrations) => {
        for (const reg of registrations) {
          reg.unregister().catch(() => {});
        }
      })
      .catch(() => {});

    if ('caches' in window) {
      caches
        .keys()
        .then((keys) => {
          for (const key of keys) {
            if (key.includes('workbox') || key.includes('vite-pwa')) {
              caches.delete(key).catch(() => {});
            }
          }
        })
        .catch(() => {});
    }
  }
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </StrictMode>,
  );
}
