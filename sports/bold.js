/* The bolder scoreboard (polish/bold.js, 2026-12-12, Jamo: "Build all four" design directions; no. 4:
   "bigger scores and headlines, fewer outlines, more team color on every card").
   Published by sports-hub/build.sh as /sports/bold.js and loaded by the shared top bar on every page.

   What it changes, from the outside (no hub markup is rebuilt):
     hub scoreboard rows (.gm.click)   each team row gets a bar in its own color, the row a faint two-color wash,
                                       scores go to 25px and the trailing score dims; the one-line phone form
                                       (.gm.dense) gets 21px scores, and its two small lines stack on a phone after a final
     hub live cards (a.card.wcard)     no outline: a team-color wash fills the card; scores go to 28px
     home page live cards (.lc)        the same wash in place of the outline and the league stripe; scores 24px
     Live Center cards (.mc)           scores 24px (the cards already carry team bars)
     section headlines                 a step bigger and heavier on phones
   Team colors: NBA and CBB rows already carry --ca / --ch; for the rest this file asks the hub's own JSH_GAME(id)
   (the record the Follow bar and Share use) and sets the two variables on the card. A card whose game has no record
   (a college football game without a feed id yet) simply keeps the plain look. Nothing here animates. */
(function(){ if (window.__jshBold) return; window.__jshBold = true;
  var D = document, W = window;
  var WASH = function(k, base){ return 'linear-gradient(120deg,color-mix(in srgb,var(--ca,transparent) ' + k + '%,' + base + ') 0%,' + base + ' 44%,' + base + ' 56%,color-mix(in srgb,var(--ch,transparent) ' + k + '%,' + base + ') 100%)'; };
  var CSS = ''
    /* hub scoreboard rows */
    + '#view .gm.click{background-image:' + WASH(15, 'transparent') + '}'
    + '#view .gm.click .tm > .row{padding-left:10px;box-shadow:inset 4px 0 0 var(--ca,transparent);border-radius:3px}'
    + '#view .gm.click .tm > .row + .row{box-shadow:inset 4px 0 0 var(--ch,transparent)}'
    + '#view .gm.click .rsc:not(.odds){font-size:25px;font-weight:800;letter-spacing:-.02em}'
    + '#view .gm.click .rsc.l{opacity:.6}'
    + '#view .gm.click .row.w .nm,#view .gm.click.islive .row .nm{font-weight:700}'
    /* the same rows in their one-line phone form (the hub already draws their team-color edge) */
    + '#view .gm.dense.click .dsc{font-weight:800}'
    + '#view .gm.dense.click .dsc .sc-num{font-size:21px;font-weight:800;letter-spacing:-.02em;line-height:1}'
    + '#view .gm.dense.click .dsc .sc-num.l{opacity:.6}'
    + '#view .gm.dense.click .dt.w .nm{font-weight:800}'
    /* a finished game's two small lines ("Heat -2.5 · o/u 222.5" and "Heat won · Heat covered") ran into each other on a
       phone when the names were long (Timberwolves): there they stack */
    + '@media (max-width:520px){#view .gm.dense.click.final .dln,#view .gm.dense.click.final .dst{grid-column:1/-1;grid-row:2;text-align:left;white-space:normal}#view .gm.dense.click.final .dst{grid-row:3}}'
    /* hub live cards */
    + '#view a.card.wcard{border-color:transparent!important;background:' + WASH(26, 'var(--surface)') + '!important}'
    + '#view a.card.wcard.livecard{border-left-color:var(--live,var(--good,#ff4d6a))!important}'
    + '#view a.card.wcard .lrow{font-size:17px;font-weight:700}#view a.card.wcard .lrow+.lrow{margin-top:5px}'   /* 12-23: the two 28px scores touched */
    + '#view a.card.wcard .lrow .sc-num{font-size:28px;font-weight:800;letter-spacing:-.02em;line-height:1}'
    /* home page live cards */
    + '.lc{border:0!important;background:' + WASH(30, 'var(--surface)') + '!important}'
    + '.lc .tl{font-size:16px}.lc .tl .sc{font-size:24px;line-height:1}.lc .tl:not(.w) .sc{opacity:.62}'
    + '.lc .tl .sw{width:26px;height:26px}'
    /* Live Center cards */
    + '.mc .tr .sc{font-size:24px;line-height:1}'
    /* headlines */
    + '@media (max-width:720px){#view .sec h2,.sec h2{font-size:22px;font-weight:800;letter-spacing:-.025em}}'
    + '@media (max-width:380px){#view .gm.click .rsc:not(.odds){font-size:22px}#view a.card.wcard .lrow .sc-num{font-size:25px}.lc .tl .sc{font-size:22px}}';
  var s = D.createElement('style'); s.id = 'jsh-bold-css'; s.textContent = CSS; (D.head || D.documentElement).appendChild(s);

  /* team colors for the hub cards that do not carry them */
  function paint(){ var v = D.getElementById('view'); if (!v || typeof W.JSH_GAME !== 'function') return;
    var els = v.querySelectorAll('.gm.click[data-href*="#/game/"]:not([data-bold]),a.wcard[href*="#/game/"]:not([data-bold])');
    for (var i = 0; i < els.length; i++) { var el = els[i]; el.setAttribute('data-bold', '1'); if (el.style.getPropertyValue('--ca')) continue;
      var id = String(el.getAttribute('data-href') || el.getAttribute('href') || '').split('#/game/')[1] || ''; id = id.split(/[\/?#]/)[0]; try { id = decodeURIComponent(id); } catch (x) {}
      var g = null; try { g = W.JSH_GAME(id); } catch (x) {} if (g && g.ac && g.hc) { el.style.setProperty('--ca', g.ac); el.style.setProperty('--ch', g.hc); } } }
  function start(){ var v = D.getElementById('view'); if (!v) return; paint();
    /* runs before the browser paints the new rows, so they never show without their colors */
    try { new MutationObserver(function(ms){ for (var i = 0; i < ms.length; i++) { var a = ms[i].addedNodes; for (var k = 0; k < a.length; k++) if (a[k].nodeType === 1) { try { paint(); } catch (x) {} return; } } }).observe(v, {childList: true, subtree: true}); } catch (x) {}
    W.addEventListener('load', paint); }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();
})();
