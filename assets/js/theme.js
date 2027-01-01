'use strict';
// Puts the colors of the last brand used on the page before it shows, so they don't flash.
try {
  const saved = JSON.parse(localStorage.getItem('og-image-builder-theme'));
  for (const [name, value] of Object.entries(saved ?? {}))
    document.documentElement.style.setProperty(name, value);
} catch {
  // the standard colors stay
}
