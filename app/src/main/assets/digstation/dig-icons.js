/* =========================================================
   DIGSTATION & LINER BOOTH v2.0 — Shared SVG Icon Library
   Unified 1.5px stroke precision hardware icons (Zero OS emojis)
   ========================================================= */
(function (global) {
  "use strict";

  const BASE_ATTR = 'class="dig-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';

  function svg(paths, extraClass) {
    const cls = extraClass ? `dig-ico ${extraClass}` : "dig-ico";
    return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  }

  const PATHS = {
    play: '<polygon points="7 5 19 12 7 19 7 5" fill="currentColor" stroke="none"/>',
    pause: '<rect x="6" y="5" width="4" height="14" rx="0.8" fill="currentColor" stroke="none"/><rect x="14" y="5" width="4" height="14" rx="0.8" fill="currentColor" stroke="none"/>',
    loop: '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
    sliders: '<line x1="4" y1="7" x2="20" y2="7"/><circle cx="9" cy="7" r="2" fill="currentColor"/><line x1="4" y1="12" x2="20" y2="12"/><circle cx="15" cy="12" r="2" fill="currentColor"/><line x1="4" y1="17" x2="20" y2="17"/><circle cx="11" cy="17" r="2" fill="currentColor"/>',
    skip: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="11 6 5 12 11 18"/>',
    next: '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="13 6 19 12 13 18"/>',
    drop: '<line x1="12" y1="5" x2="12" y2="19"/><polyline points="6 13 12 19 18 13"/>',
    star: '<polygon points="12 3 14.9 8.9 21.4 9.8 16.7 14.4 17.8 20.8 12 17.7 6.2 20.8 7.3 14.4 2.6 9.8 9.1 8.9 12 3"/>',
    starFill: '<polygon points="12 3 14.9 8.9 21.4 9.8 16.7 14.4 17.8 20.8 12 17.7 6.2 20.8 7.3 14.4 2.6 9.8 9.1 8.9 12 3" fill="currentColor"/>',
    flip: '<path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M3 21v-5h5"/>',
    dig: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><line x1="12" y1="3" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="21"/>',
    stock: '<rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8"/><line x1="9" y1="13" x2="15" y2="13"/>',
    queue: '<line x1="4" y1="6" x2="16" y2="6"/><line x1="4" y1="12" x2="16" y2="12"/><line x1="4" y1="18" x2="12" y2="18"/><polygon points="17 15 21 18 17 21 17 15" fill="currentColor" stroke="none"/>',
    taste: '<rect x="4" y="13" width="3" height="7"/><rect x="10.5" y="8" width="3" height="12"/><rect x="17" y="4" width="3" height="16"/>',
    filter: '<polygon points="3 5 21 5 14 13 14 19 10 21 10 13 3 5"/>',
    radio: '<circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/><path d="M8.5 8.5a5 5 0 0 0 0 7"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M5.6 5.6a9 9 0 0 0 0 12.8"/><path d="M18.4 5.6a9 9 0 0 1 0 12.8"/>',
    video: '<rect x="3" y="5" width="18" height="14" rx="2"/><polygon points="10 9 16 12 10 15 10 9" fill="currentColor" stroke="none"/>',
    booth: '<path d="M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4z"/><path d="M20 5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6z"/>',
    spotify: '<circle cx="12" cy="12" r="9"/><path d="M7.5 10c3-1 6.5-.8 9.2.6"/><path d="M8.3 13c2.4-.7 5.2-.5 7.4.5"/><path d="M9.1 15.8c1.8-.5 3.9-.4 5.6.4"/>',
    ai: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z"/><circle cx="19" cy="18" r="1.2" fill="currentColor" stroke="none"/>',
    search: '<circle cx="11" cy="11" r="7"/><line x1="16.5" y1="16.5" x2="21" y2="21"/>',
    close: '<line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/>',
    trash: '<polyline points="4 7 20 7"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/>',
    export: '<path d="M12 3v12"/><polyline points="7 8 12 3 17 8"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
    import: '<path d="M12 15V3"/><polyline points="7 10 12 15 17 10"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
    external: '<path d="M14 4h6v6"/><line x1="10" y1="14" x2="20" y2="4"/><path d="M18 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6"/>',
    chevronUp: '<polyline points="6 15 12 9 18 15"/>',
    chevronDown: '<polyline points="6 9 12 15 18 9"/>',
    chevronLeft: '<polyline points="15 6 9 12 15 18"/>',
    desktop: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><line x1="8" y1="20" x2="16" y2="20"/><line x1="12" y1="16" x2="12" y2="20"/>',
    mobile: '<rect x="7" y="2.5" width="10" height="19" rx="2"/><line x1="11" y1="18" x2="13" y2="18"/>',
    vinyl: '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="6" stroke-opacity="0.4"/><circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="0.8" fill="currentColor" stroke="none"/>',
    lyrics: '<line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="11" x2="16" y2="11"/><line x1="4" y1="16" x2="18" y2="16"/><line x1="4" y1="20" x2="12" y2="20"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/>',
    check: '<polyline points="4 12 9.5 17.5 20 6.5"/>',
    menu: '<line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="16" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/>',
    wave: '<line x1="4" y1="10" x2="4" y2="14"/><line x1="8" y1="6" x2="8" y2="18"/><line x1="12" y1="3" x2="12" y2="21"/><line x1="16" y1="7" x2="16" y2="17"/><line x1="20" y1="10" x2="20" y2="14"/>'
  };

  const DIG_ICONS = {};
  Object.keys(PATHS).forEach(function (k) {
    DIG_ICONS[k] = function (extraClass) {
      return svg(PATHS[k], extraClass || "");
    };
  });

  // Large precision vinyl line-art placeholder for loading / missing artwork
  DIG_ICONS.vinylPlaceholder = function () {
    return (
      '<svg class="vinyl-svg" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<circle cx="60" cy="60" r="52" stroke="currentColor" stroke-width="1.2" stroke-opacity="0.55"/>' +
      '<circle cx="60" cy="60" r="43" stroke="currentColor" stroke-width="0.7" stroke-opacity="0.32" stroke-dasharray="6 4"/>' +
      '<circle cx="60" cy="60" r="34" stroke="currentColor" stroke-width="0.7" stroke-opacity="0.28"/>' +
      '<circle cx="60" cy="60" r="25" stroke="currentColor" stroke-width="0.7" stroke-opacity="0.22" stroke-dasharray="3 5"/>' +
      '<circle cx="60" cy="60" r="16" stroke="currentColor" stroke-width="1.2" stroke-opacity="0.7"/>' +
      '<circle cx="60" cy="60" r="3.5" fill="currentColor" fill-opacity="0.75"/>' +
      '<line x1="60" y1="2" x2="60" y2="10" stroke="currentColor" stroke-width="1" stroke-opacity="0.4"/>' +
      '<line x1="60" y1="110" x2="60" y2="118" stroke="currentColor" stroke-width="1" stroke-opacity="0.4"/>' +
      '<line x1="2" y1="60" x2="10" y2="60" stroke="currentColor" stroke-width="1" stroke-opacity="0.4"/>' +
      '<line x1="110" y1="60" x2="118" y2="60" stroke="currentColor" stroke-width="1" stroke-opacity="0.4"/>' +
      '</svg>'
    );
  };

  DIG_ICONS.BASE_ATTR = BASE_ATTR;

  // Hydrate any static <span data-ico="name"></span> placeholders on DOM ready
  DIG_ICONS.hydrate = function (root) {
    const scope = root || document;
    if (!scope || !scope.querySelectorAll) return;
    const nodes = scope.querySelectorAll("[data-ico]");
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      const name = el.getAttribute("data-ico");
      const cls = el.getAttribute("data-ico-cls") || "";
      if (name && typeof DIG_ICONS[name] === "function") {
        el.innerHTML = DIG_ICONS[name](cls);
      }
    }
  };

  global.DIG_ICONS = DIG_ICONS;
})(window);
