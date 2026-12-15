(() => {
  'use strict';
  const key = 'amaryllis.theme';
  const root = document.documentElement;
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const normalize = (value) =>
    value === 'light' || value === 'dark' ? value : 'system';
  let mode = 'system';
  try {
    mode = normalize(window.localStorage.getItem(key));
  } catch {
    // Preferences are optional; the site remains usable without storage.
  }

  const effectiveScheme = () =>
    mode === 'system' ? (media.matches ? 'dark' : 'light') : mode;

  function apply() {
    if (mode === 'system') delete root.dataset.phyllotaxisScheme;
    else root.dataset.phyllotaxisScheme = mode;
    const toggle = document.getElementById('theme-toggle');
    const state = document.getElementById('theme-state');
    const scheme = effectiveScheme();
    if (toggle) toggle.setAttribute('aria-pressed', String(scheme === 'dark'));
    if (state) {
      state.textContent =
        mode === 'system' ? 'System: ' + scheme : 'Selected: ' + scheme;
    }
  }

  function select(next) {
    mode = normalize(next);
    try {
      if (mode === 'system') window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, mode);
    } catch {
      // The selection still works in this document.
    }
    apply();
  }

  apply();
  media.addEventListener('change', () => {
    if (mode === 'system') apply();
  });
  window.addEventListener('storage', (event) => {
    if (event.key !== key && event.key !== null) return;
    try {
      if (event.storageArea !== window.localStorage) return;
    } catch {
      return;
    }
    mode = normalize(event.newValue);
    apply();
  });
  document.addEventListener('DOMContentLoaded', () => {
    const controls = document.getElementById('theme-controls');
    const toggle = document.getElementById('theme-toggle');
    const reset = document.getElementById('theme-system');
    if (!controls || !toggle || !reset) return;
    toggle.addEventListener('click', () =>
      select(effectiveScheme() === 'dark' ? 'light' : 'dark')
    );
    reset.addEventListener('click', () => select('system'));
    apply();
    controls.hidden = false;
  });
})();
