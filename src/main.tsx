import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import ApplicationRoot from './cloud/ApplicationRoot';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ApplicationRoot />
  </StrictMode>,
);
