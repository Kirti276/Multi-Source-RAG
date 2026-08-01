import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.tsx';
import './styles/globals.css';

// Prevent duplicate mounting in case the script runs multiple times
const EXISTING_ROOT = document.getElementById('browsergpt-extension-root');
if (!EXISTING_ROOT) {
  // 1. Create top-level container element
  const container = document.createElement('div');
  container.id = 'browsergpt-extension-root';
  // Ensure the root container itself doesn't occupy page layout space
  container.style.position = 'static';
  container.style.zIndex = '999999';
  document.body.appendChild(container);

  // 2. Attach Shadow DOM
  const shadowRoot = container.attachShadow({ mode: 'open' });

  // 3. Create a style link for Tailwind stylesheet
  // Since Vite bundles all styles into a single style.css file under assets/
  const stylesheetLink = document.createElement('link');
  stylesheetLink.rel = 'stylesheet';
  stylesheetLink.href = chrome.runtime.getURL('assets/style.css');
  shadowRoot.appendChild(stylesheetLink);

  // 4. Create mounting point for React inside the shadow root
  const mountPoint = document.createElement('div');
  mountPoint.id = 'browsergpt-mount-point';
  shadowRoot.appendChild(mountPoint);

  // 5. Mount the React application
  ReactDOM.createRoot(mountPoint).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}
