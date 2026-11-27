(() => {
  const root = document.documentElement;
  const palette = new URLSearchParams(location.search).get('palette');
  const themes = {forest:'#1b2d24', wine:'#41212f', midnight:'#192942'};
  if (Object.hasOwn(themes, palette)) {
    root.dataset.palette = palette;
    document.querySelector('meta[name="theme-color"]').content = themes[palette];
  }

  const navigation = performance.getEntriesByType('navigation')[0];
  if ((!location.hash || location.hash === '#cover') &&
      navigation?.type !== 'back_forward' &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    root.classList.add('intro-active');
    window.setTimeout(() => root.classList.remove('intro-active'), 2600);
  }
})();
