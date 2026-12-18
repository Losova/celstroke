import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import App from './App.jsx';
import './index.css';

const school = import.meta.env.VITE_SCHOOL === 'true';
const Router = school ? MemoryRouter : BrowserRouter;
const bootFallback = document.getElementById('boot-fallback');

if (bootFallback) {
  bootFallback.remove();
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Router basename={school ? "/" : import.meta.env.BASE_URL}>
      <App />
    </Router>
  </StrictMode>
);
