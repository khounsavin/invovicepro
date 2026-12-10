import {StrictMode, Suspense} from 'react';
import {createRoot} from 'react-dom/client';
import ApplicationRoot from './cloud/ApplicationRoot';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense fallback={<div role="status" className="min-h-screen flex items-center justify-center text-secondary">Loading workspace...</div>}>
      <ApplicationRoot />
    </Suspense>
  </StrictMode>,
);
