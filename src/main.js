import './styles/main.css';
import { createDentalViewer } from './viewer.js';

const ui = {
  host: document.querySelector('#canvas-host'),
  status: document.querySelector('#status-text'),
  overlay: document.querySelector('#loading-overlay'),
  loadingTitle: document.querySelector('#loading-title'),
  loadingDetail: document.querySelector('#loading-detail'),
  error: document.querySelector('#error-overlay'),
  errorDetail: document.querySelector('#error-detail'),
};

createDentalViewer(ui).catch((error) => {
  console.error('Dental viewer initialization failed:', error);
  ui.overlay.hidden = true;
  ui.error.hidden = false;
  ui.errorDetail.textContent = error.message || 'An unexpected error occurred.';
  ui.status.textContent = 'Unable to load model';
});
