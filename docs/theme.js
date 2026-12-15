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
    if (toggle)
      toggle.setAttribute('aria-pressed', String(effectiveScheme() === 'dark'));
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
    const toggle = document.getElementById('theme-toggle');
    if (!toggle) return;
    toggle.addEventListener('click', () => {
      const next = effectiveScheme() === 'dark' ? 'light' : 'dark';
      const systemScheme = media.matches ? 'dark' : 'light';
      // Returning to the OS scheme resumes automatic theme selection.
      select(next === systemScheme ? 'system' : next);
    });
    apply();
    toggle.hidden = false;
  });
})();
