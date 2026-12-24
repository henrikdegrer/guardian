// Puts the chosen look on the page before anything is drawn, so that it does not start in the wrong one. The rest is in src/lib/look.ts.
try {
  var look = localStorage.getItem('musicai-preview.look');
  if (look === 'light' || (look === 'auto' && matchMedia('(prefers-color-scheme: light)').matches)) {
    document.documentElement.dataset.look = 'light';
    // The bar round the page takes the ground of the look. It is --bg of the light look in src/music/theme.css.
    document.querySelector('meta[name=theme-color]').content = '#f5eedf';
  }
} catch (e) {
  // without storage it stays dark
}
