// preload.js — runs in renderer context before page loads
// Kept minimal: no Node.js APIs exposed to renderer (web app handles everything)
window.addEventListener('DOMContentLoaded', () => {
  // App version in title if needed
  const { app } = require('electron').remote || {};
});
