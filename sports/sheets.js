/* One pop-up look + loading placeholders (polish/sheets.js, 2026-12-12, Jamo: "Build all four" design directions; no. 3).
   Published by sports-hub/build.sh as /sports/sheets.js and loaded by the shared top bar on every page.

   1. One look for every pop-up. The hub grew nine pop-ups with five different looks. This file does not rebuild any of
      them; it gives them the Catch me up sheet's look from the outside:
        the dim behind   rgba(3,6,14,.62) + a 6px blur
        the panel        22px corners, a thin light edge, one deep shadow, the navy sheet fill in the dark themes
                         (the light theme keeps each panel's own light fill, since its words are dark)
        the way in       the panel rises 24px and fades in over .26s; the dim fades in
        on phones        the hub Info pop-up becomes a bottom sheet, like Catch me up and the More sheet
      Covered: hub search (#palette .pal-box), site search (.jss .jss-box), the phone More sheet (.bsheet .bs-panel),
      the hub Info pop-up (dialog), Share (.sh-ov), the player card (.pc-back), the Alerts PIN box (.modal .mbox) and
      college football's game-day sheet (#gd2-sheet, dim and corners only: it slides by its own rule).
      Catch me up (.cmu) is the reference and is left alone.

   2. Loading placeholders outside the hubs' pages. Inside a hub page (#view), polish/moments.js already puts three
      soft bars under any "Loading ..." line. The class jsh-load here gives the same bars to waiting lines elsewhere:
      Catch me up ("Reading the game..."), the player card ("Loading the card...") and the Live Center's first load.
      Add jsh-load-c when the line is centered. The words stay; no motion with prefers-reduced-motion. */
(function(){ if (window.__jshSheets) return; window.__jshSheets = true;
  var D = document, DARK = 'html:not([data-theme="light"]):not(.jsh-lt):not(.light) ';
  var CSS = ''
    /* the dim */
    + '#palette,.bs-back,.jss,#pinm.modal,.gd2-sh-bd{background:rgba(3,6,14,.62)!important;-webkit-backdrop-filter:blur(6px)!important;backdrop-filter:blur(6px)!important}'
    + 'dialog::backdrop{background:rgba(3,6,14,.62);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}'
    + '.sh-ov,.pc-back{-webkit-backdrop-filter:blur(6px)!important;backdrop-filter:blur(6px)!important}'
    /* the panel */
    + '.pal-box,dialog,.mbox{border-radius:22px!important;box-shadow:0 24px 70px -18px rgba(0,0,0,.75)!important}'
    + '.bs-panel,#gd2-sheet{border-radius:22px 22px 0 0!important;box-shadow:0 -18px 60px -10px rgba(0,0,0,.7)!important}'
    + '@media (min-width:601px){.jss-box{border-radius:22px!important;box-shadow:0 24px 70px -18px rgba(0,0,0,.75)!important}}'
    + DARK + '.pal-box,' + DARK + 'dialog,' + DARK + '.mbox,' + DARK + '.bs-panel,' + DARK + '.jss-box{background:linear-gradient(180deg,#141b2d,#0b101d)!important;border-color:rgba(255,255,255,.14)!important;color:#f2f5fb}'
    + DARK + '.pal-box input{background:transparent!important}'
    + '.bs-grab{width:40px!important;height:4px!important;border-radius:2px!important;background:rgba(127,140,165,.5)!important}'
    + '.bs-x{display:grid;place-items:center;width:44px;height:44px;border-radius:50%;border:1px solid rgba(127,140,165,.32)!important;background:rgba(127,140,165,.12)!important;font-size:20px!important}'
    + '.bs-x:hover{background:rgba(127,140,165,.22)!important}'
    /* the way in */
    + '@keyframes jshUp{from{transform:translateY(24px);opacity:.35}to{transform:none;opacity:1}}@keyframes jshDim{from{opacity:0}to{opacity:1}}'
    + '.pal-box,.bs-panel,dialog[open],.jss-box,.mbox{animation:jshUp .26s cubic-bezier(.2,.8,.2,1)}'
    + '#palette,.bs-back,.jss,#pinm.modal{animation:jshDim .2s ease}dialog[open]::backdrop{animation:jshDim .2s ease}'
    /* phones: the Info pop-up is a bottom sheet */
    + '@media (max-width:719px){dialog[open]{margin:auto 0 0!important;width:100%!important;max-width:100%!important;max-height:88vh;max-height:88dvh;overflow:auto;overscroll-behavior:contain;border-radius:22px 22px 0 0!important;border-bottom:0!important;padding-bottom:calc(22px + env(safe-area-inset-bottom,0px))!important;box-sizing:border-box}}'
    /* loading placeholders */
    + '.jsh-load{--sk:rgba(255,255,255,.1);--sh:rgba(255,255,255,.2)}[data-theme="light"] .jsh-load,html.jsh-lt .jsh-load,html.light .jsh-load{--sk:rgba(15,23,42,.1);--sh:rgba(255,255,255,.75)}'
    + '.pc .jsh-load,.cmu .jsh-load{--sk:rgba(255,255,255,.1);--sh:rgba(255,255,255,.2)}'
    + '.jsh-load::after{content:"";display:block;height:58px;margin-top:10px;background:linear-gradient(100deg,transparent 30%,var(--sh) 50%,transparent 70%) -120% 0/220% 100% no-repeat,var(--sk);'
    + '-webkit-mask:linear-gradient(#000,#000) 0 0/92% 14px no-repeat,linear-gradient(#000,#000) 0 22px/74% 14px no-repeat,linear-gradient(#000,#000) 0 44px/58% 14px no-repeat;mask:linear-gradient(#000,#000) 0 0/92% 14px no-repeat,linear-gradient(#000,#000) 0 22px/74% 14px no-repeat,linear-gradient(#000,#000) 0 44px/58% 14px no-repeat;'
    + 'animation:jshSheen 1.5s linear infinite}.jsh-load-c::after{-webkit-mask-position:50% 0,50% 22px,50% 44px;mask-position:50% 0,50% 22px,50% 44px}@keyframes jshSheen{from{background-position:220% 0}to{background-position:-120% 0}}'
    + '@media (prefers-reduced-motion:reduce){.pal-box,.bs-panel,dialog[open],.jss-box,.mbox,#palette,.bs-back,.jss,#pinm.modal,dialog[open]::backdrop,.jsh-load::after{animation:none}}';
  var s = D.createElement('style'); s.id = 'jsh-sheets-css'; s.textContent = CSS; (D.head || D.documentElement).appendChild(s);

  /* a pop-up that opens with its Close button focused has scrolled itself to the end: start it at the top */
  function tops(){ var ds = D.querySelectorAll('dialog'); for (var i = 0; i < ds.length; i++) { var d = ds[i]; if (!d.open) d.__jshTop = 0; else if (!d.__jshTop) { d.__jshTop = 1; d.scrollTop = 0; } } }
  function start(){ tops(); try { new MutationObserver(tops).observe(D.body, {subtree: true, attributes: true, attributeFilter: ['open']}); } catch (x) {} }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();
})();
