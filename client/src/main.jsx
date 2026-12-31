import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BRAND } from './config/brand';
import './theme/global.css';
import App from './App';

document.title = `${BRAND.NAME} — ${BRAND.TAGLINE}`;

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
