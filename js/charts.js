(function (root) {
  'use strict';

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function showTooltip(evt, html) {
    var t = document.getElementById('chartTooltip');
    if (!t) return; t.innerHTML = html; t.classList.add('visible'); t.setAttribute('aria-hidden', 'false'); moveTooltip(evt);
  }
  function moveTooltip(evt) {
    var t = document.getElementById('chartTooltip');
    if (!t) return;
    var x = evt.clientX + 14, y = evt.clientY + 14;
    if (x + 260 > window.innerWidth) x = Math.max(8, evt.clientX - 250);
    if (y + 110 > window.innerHeight) y = Math.max(8, evt.clientY - 100);
    t.style.left = x + 'px'; t.style.top = y + 'px';
  }
  function hideTooltip() { var t = document.getElementById('chartTooltip'); if (t) { t.classList.remove('visible'); t.setAttribute('aria-hidden', 'true'); } }
  function svgOpen(W, H, label) {
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" dir="ltr" style="min-width:' + W + 'px;width:100%;height:auto;display:block;direction:ltr;unicode-bidi:isolate;" role="img" aria-label="' + esc(label) + '">';
  }

  function renderWaterfall(container, model, lang) {
    var labels = root.WorkforceI18n.t(lang, 'wfLabels');
    var steps = model.waterfall;
    var maxVal = Math.max(20, model.kpis.grossTrainM * 1.18);
    var W = 680, H = 310, padL = 48, padR = 20, padT = 34, padB = 64;
    var cw = W - padL - padR, ch = H - padT - padB, sw = cw / steps.length, bw = Math.min(58, sw * 0.62);
    function yPos(v) { return padT + ch - (Math.max(0, v) / maxVal) * ch; }

    var svg = [svgOpen(W, H, 'Training ROI Waterfall')];
    svg.push('<defs>' +
      '<linearGradient id="wfSl" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#334155"/><stop offset="100%" stop-color="#0F172A"/></linearGradient>' +
      '<linearGradient id="wfAm" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#D97706"/><stop offset="100%" stop-color="#92400E"/></linearGradient>' +
      '<linearGradient id="wfBl" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#3B82F6"/><stop offset="100%" stop-color="#1D4ED8"/></linearGradient>' +
      '<linearGradient id="wfEm" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#10B981"/><stop offset="100%" stop-color="#047857"/></linearGradient>' +
    '</defs>');

    for (var g = 0; g <= 4; g++) {
      var gv = (maxVal / 4) * g, gy = yPos(gv);
      svg.push('<line x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + gy.toFixed(1) + '" stroke="var(--s-border)" stroke-dasharray="3,3"/>');
      svg.push('<text x="' + (padL - 8) + '" y="' + (gy + 4).toFixed(1) + '" text-anchor="end" font-size="12" fill="var(--s-muted)">' + Math.round(gv) + '</text>');
    }
    steps.forEach(function (st, idx) {
      var cx = padL + idx * sw + sw / 2, x = cx - bw / 2;
      var topY = yPos(Math.max(st.start, st.end)), botY = yPos(Math.min(st.start, st.end)), h = Math.max(4, botY - topY);
      var fill = 'url(#wfSl)', tc = 'var(--s-ink)';
      if (st.type === 'delta') { fill = 'url(#wfAm)'; tc = 'var(--s-warning)'; }
      else if (st.type === 'subtotal') { fill = 'url(#wfBl)'; tc = 'var(--s-brand)'; }
      else if (st.type === 'plus' || st.type === 'final') { fill = 'url(#wfEm)'; tc = 'var(--s-accent)'; }

      if (idx > 0) {
        var prev = steps[idx - 1], cy = yPos(prev.type === 'delta' ? prev.start : prev.end);
        svg.push('<line x1="' + (padL + (idx - 1) * sw + sw / 2 + bw / 2).toFixed(1) + '" y1="' + cy.toFixed(1) + '" x2="' + x.toFixed(1) + '" y2="' + cy.toFixed(1) + '" stroke="var(--s-border-strong)" stroke-dasharray="3,2"/>');
      }
      var lbl = labels[st.key] || st.key, sign = st.type === 'plus' ? '+' : '';
      svg.push('<g class="wf-group" tabindex="0" data-label="' + esc(lbl) + '" data-val="' + sign + st.value.toFixed(2) + '" style="cursor:pointer;">');
      svg.push('<rect class="wf-bar" x="' + x.toFixed(1) + '" y="' + topY.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="5" fill="' + fill + '"/>');
      svg.push('<text x="' + cx.toFixed(1) + '" y="' + (topY - 8).toFixed(1) + '" text-anchor="middle" font-size="12" font-weight="700" fill="' + tc + '">' + sign + st.value.toFixed(1) + 'M</text>');
      var words = lbl.split(' '), l1 = words.slice(0, Math.ceil(words.length / 2)).join(' '), l2 = words.slice(Math.ceil(words.length / 2)).join(' ');
      svg.push('<text x="' + cx.toFixed(1) + '" y="' + (H - 36) + '" text-anchor="middle" font-size="12" font-weight="600" fill="var(--s-muted)">' + esc(l1) + '</text>');
      if (l2) svg.push('<text x="' + cx.toFixed(1) + '" y="' + (H - 18) + '" text-anchor="middle" font-size="12" font-weight="600" fill="var(--s-muted)">' + esc(l2) + '</text>');
      svg.push('</g>');
    });
    svg.push('</svg>');
    container.innerHTML = svg.join('');
    container.querySelectorAll('.wf-group').forEach(function (el) {
      el.addEventListener('mouseenter', function (ev) { showTooltip(ev, '<strong>' + esc(el.getAttribute('data-label')) + '</strong><br>SAR ' + esc(el.getAttribute('data-val')) + 'M'); });
      el.addEventListener('mousemove', moveTooltip); el.addEventListener('mouseleave', hideTooltip);
    });
  }

  function renderWaveLoads(container, model, lang) {
    var loads = model.placement.waveLoads;
    var maxSeats = Math.max(40, Math.max.apply(null, loads.map(function (w) { return w.seats; })) * 1.18);
    var W = 540, H = 310, padL = 30, padR = 210, padT = 30, padB = 56;
    var cw = W - padL - padR, ch = H - padT - padB, sw = cw / loads.length, bw = 46;
    var solved = model.simParams.conflictSolverOn;

    var svg = [svgOpen(W, H, 'Wave Loads and Conflict Elimination Ring')];
    loads.forEach(function (wl, idx) {
      var cx = padL + idx * sw + sw / 2, x = cx - bw / 2, bh = (wl.seats / maxSeats) * ch, y = padT + ch - bh;
      var fill = solved ? '#047857' : '#92400E';
      svg.push('<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw + '" height="' + bh.toFixed(1) + '" rx="5" fill="' + fill + '"/>');
      svg.push('<text x="' + cx.toFixed(1) + '" y="' + (y - 8).toFixed(1) + '" text-anchor="middle" font-size="12" font-weight="700" fill="var(--s-ink)">' + wl.seats + '</text>');
      svg.push('<text x="' + cx.toFixed(1) + '" y="' + (H - 30) + '" text-anchor="middle" font-size="12" font-weight="600" fill="var(--s-muted)">W' + wl.wave + '</text>');
    });

    // Right-hand Clash Elimination Radial Ring
    var rx = 435, ry = 132, R = 64, circ = 2 * Math.PI * R;
    var resolvedPct = model.kpis.baseConflicts > 0 ? model.kpis.resolvedConflicts / model.kpis.baseConflicts : 1;
    svg.push('<circle cx="' + rx + '" cy="' + ry + '" r="' + R + '" fill="none" stroke="var(--s-surface-alt)" stroke-width="14"/>');
    svg.push('<circle cx="' + rx + '" cy="' + ry + '" r="' + R + '" fill="none" stroke="' + (solved ? '#047857' : '#B91C1C') + '" stroke-width="14" stroke-dasharray="' + (circ * resolvedPct).toFixed(1) + ' ' + circ.toFixed(1) + '" transform="rotate(-90 ' + rx + ' ' + ry + ')" stroke-linecap="round"/>');
    svg.push('<text x="' + rx + '" y="' + (ry + 2) + '" text-anchor="middle" font-size="18" font-weight="700" fill="var(--s-ink)">' + model.kpis.postConflicts + ' / ' + model.kpis.baseConflicts + '</text>');
    svg.push('<text x="' + rx + '" y="' + (ry + 22) + '" text-anchor="middle" font-size="12" font-weight="600" fill="var(--s-muted)">Clashes</text>');

    var foot = solved ? (lang === 'ar' ? '0 تعارضات قيادية (المدير ≠ النائب)' : '0 Manager/Deputy Conflicts (100% Staggered)') : (model.kpis.baseConflicts + ' Active Conflicts');
    svg.push('<text x="' + (W / 2) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="12" font-weight="700" fill="' + (solved ? 'var(--s-accent)' : 'var(--s-danger)') + '">' + esc(foot) + '</text>');
    svg.push('</svg>');
    container.innerHTML = svg.join('');
  }

  function renderNitaqatGauge(container, model) {
    var pct = model.kpis.saudiPct, tgt = model.simParams.saudiTargetPct;
    var W = 540, H = 290, cx = 270, cy = 175, R = 114;
    function pt(p) { var a = Math.PI - (Math.max(0, Math.min(100, p)) / 100) * Math.PI; return [cx + R * Math.cos(a), cy - R * Math.sin(a)]; }
    var pCur = pt(pct), pPlat = pt(75), pTgt = pt(tgt);

    var svg = [svgOpen(W, H, 'Nitaqat Saudization Speedometer')];
    svg.push('<path d="M' + (cx - R) + ',' + cy + ' A' + R + ',' + R + ' 0 0,1 ' + (cx + R) + ',' + cy + '" fill="none" stroke="var(--s-surface-alt)" stroke-width="24" stroke-linecap="round"/>');
    svg.push('<path d="M' + (cx - R) + ',' + cy + ' A' + R + ',' + R + ' 0 0,1 ' + pCur[0].toFixed(1) + ',' + pCur[1].toFixed(1) + '" fill="none" stroke="#1D4ED8" stroke-width="24" stroke-linecap="round"/>');
    svg.push('<circle cx="' + pPlat[0].toFixed(1) + '" cy="' + pPlat[1].toFixed(1) + '" r="6" fill="#047857" stroke="#FFFFFF" stroke-width="2"/>');
    svg.push('<circle cx="' + pTgt[0].toFixed(1) + '" cy="' + pTgt[1].toFixed(1) + '" r="7" fill="#92400E" stroke="#FFFFFF" stroke-width="2"/>');

    svg.push('<text x="' + cx + '" y="' + (cy - 34) + '" text-anchor="middle" font-size="24" font-weight="700" fill="var(--s-ink)">' + pct.toFixed(1) + '%</text>');
    svg.push('<text x="' + cx + '" y="' + (cy - 10) + '" text-anchor="middle" font-size="12" font-weight="700" fill="var(--s-brand)">' + esc(model.kpis.overallBand) + ' · Target ' + tgt + '%</text>');

    var bands = [['Low <60%', '#B91C1C'], ['Mid 60-67%', '#92400E'], ['High 68-74%', '#1D4ED8'], ['Platinum 75%+', '#047857']];
    bands.forEach(function (b, i) {
      var bx = 28 + i * 126;
      svg.push('<rect x="' + bx + '" y="220" width="116" height="32" rx="8" fill="var(--s-surface-alt)" stroke="' + b[1] + '"/>');
      svg.push('<text x="' + (bx + 58) + '" y="240" text-anchor="middle" font-size="12" font-weight="700" fill="var(--s-ink)">' + b[0] + '</text>');
    });
    svg.push('</svg>');
    container.innerHTML = svg.join('');
  }

  function renderRetireCliff(container, model) {
    var k = model.kpis;
    var activeCut = model.simParams.retireCutoffMonths;
    var pts = [
      { m: 'Now', cnt: 0, w: 0 },
      { m: '12m', cnt: k.retire12m, w: +(k.avoidedRetireWasteM * (k.retire12m / Math.max(1, k.retire36m))).toFixed(2) },
      { m: '24m', cnt: k.retire24m, w: +(k.avoidedRetireWasteM * (k.retire24m / Math.max(1, k.retire36m))).toFixed(2) },
      { m: '36m', cnt: k.retire36m, w: k.avoidedRetireWasteM }
    ];
    var W = 540, H = 290, padL = 52, padR = 72, padT = 30, padB = 46;
    var cw = W - padL - padR, ch = H - padT - padB;
    var maxC = Math.max(50, k.retire36m * 1.15);
    function xp(i) { return padL + (i / 3) * cw; }
    function yp(v) { return padT + ch - (v / maxC) * ch; }

    var svg = [svgOpen(W, H, 'Retirement Cliff Trajectory')];
    svg.push('<defs><linearGradient id="retArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#D97706" stop-opacity="0.35"/><stop offset="100%" stop-color="#D97706" stop-opacity="0.03"/></linearGradient></defs>');
    for (var g = 0; g <= 3; g++) {
      var gv = Math.round((maxC / 3) * g), gy = yp(gv);
      svg.push('<line x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + gy.toFixed(1) + '" stroke="var(--s-border)" stroke-dasharray="3,3"/>');
      svg.push('<text x="' + (padL - 8) + '" y="' + (gy + 4).toFixed(1) + '" text-anchor="end" font-size="12" fill="var(--s-muted)">' + gv + '</text>');
    }
    var p = pts.map(function (pt, i) { return (i === 0 ? 'M' : 'L') + xp(i).toFixed(1) + ',' + yp(pt.cnt).toFixed(1); }).join(' ');
    svg.push('<path d="' + p + ' L' + xp(3).toFixed(1) + ',' + (padT + ch) + ' L' + xp(0).toFixed(1) + ',' + (padT + ch) + ' Z" fill="url(#retArea)"/>');
    svg.push('<path d="' + p + '" fill="none" stroke="#92400E" stroke-width="3" stroke-linecap="round"/>');

    pts.forEach(function (pt, i) {
      var x = xp(i), y = yp(pt.cnt), isCut = (pt.m === activeCut + 'm');
      svg.push('<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (isCut ? 7 : 5) + '" fill="' + (isCut ? '#047857' : '#92400E') + '" stroke="#FFFFFF" stroke-width="2"/>');
      svg.push('<text x="' + x.toFixed(1) + '" y="' + (H - 14) + '" text-anchor="middle" font-size="12" font-weight="600" fill="var(--s-muted)">' + pt.m + '</text>');
      if (i > 0) svg.push('<text x="' + x.toFixed(1) + '" y="' + (y - 11).toFixed(1) + '" text-anchor="middle" font-size="12" font-weight="700" fill="var(--s-ink)">' + pt.cnt + '</text>');
    });
    svg.push('<rect x="' + (W - padR + 6) + '" y="' + (yp(k.retire36m) - 12).toFixed(1) + '" width="62" height="24" rx="12" fill="#92400E"/><text x="' + (W - padR + 37) + '" y="' + (yp(k.retire36m) + 4).toFixed(1) + '" text-anchor="middle" font-size="12" font-weight="700" fill="#FFFFFF">' + k.avoidedRetireWasteM.toFixed(1) + 'M</text>');
    svg.push('</svg>');
    container.innerHTML = svg.join('');
  }

  function renderFamilyMatrix(container, model, lang) {
    var fams = (model.families || []).slice().sort(function (a, b) { return b.retireWaste36mM - a.retireWaste36mM; });
    var maxHc = Math.max(100, Math.max.apply(null, fams.map(function (f) { return f.headcount; })));
    var W = 740, rowH = 42, padL = 225, padR = 175, padT = 16, H = padT + fams.length * rowH + 14;
    var barArea = W - padL - padR;

    var svg = [svgOpen(W, H, 'Job Family Exposure Matrix')];
    fams.forEach(function (f, i) {
      var y = padT + i * rowH, bw = (f.headcount / maxHc) * barArea, saudiW = bw * (f.saudiPct / 100);
      var nm = lang === 'ar' ? f.name_ar : f.name_en;
      if (nm.length > 26) nm = nm.slice(0, 24) + '…';
      svg.push('<text x="' + (padL - 10) + '" y="' + (y + 22) + '" text-anchor="end" font-size="12" font-weight="600" fill="var(--s-ink)">' + esc(nm) + '</text>');
      svg.push('<rect x="' + padL + '" y="' + (y + 8) + '" width="' + bw.toFixed(1) + '" height="18" rx="4" fill="var(--s-surface-alt)"/>');
      svg.push('<rect x="' + padL + '" y="' + (y + 8) + '" width="' + saudiW.toFixed(1) + '" height="18" rx="4" fill="#1D4ED8"/>');
      svg.push('<text x="' + (W - 8) + '" y="' + (y + 22) + '" text-anchor="end" font-size="12" font-weight="700" fill="var(--s-ink)">' + f.headcount + ' · ' + f.retire36m + ' exits · SAR ' + f.retireWaste36mM.toFixed(2) + 'M</text>');
    });
    svg.push('</svg>');
    container.innerHTML = svg.join('');
  }

  function renderNitaqatBars(container, model, lang) {
    var regs = model.regions.slice().sort(function (a, b) { return b.saudiPct - a.saudiPct; });
    var W = 740, rowH = 36, padL = 160, padR = 152, padT = 18;
    var H = padT + regs.length * rowH + 28, barArea = W - padL - padR;

    var svg = [svgOpen(W, H, '10-Region Nitaqat Compliance')];
    var platX = padL + 0.75 * barArea;
    svg.push('<line x1="' + platX.toFixed(1) + '" y1="8" x2="' + platX.toFixed(1) + '" y2="' + (H - 22) + '" stroke="#047857" stroke-width="2" stroke-dasharray="4,3"/>');
    svg.push('<text x="' + platX.toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle" font-size="12" font-weight="700" fill="var(--s-accent)">Platinum 75%</text>');
    regs.forEach(function (r, idx) {
      var y = padT + idx * rowH, w = (r.saudiPct / 100) * barArea;
      var col = r.saudiPct >= 75 ? '#047857' : (r.saudiPct >= 68 ? '#1D4ED8' : (r.saudiPct >= 60 ? '#92400E' : '#B91C1C'));
      svg.push('<text x="' + (padL - 8) + '" y="' + (y + 18) + '" text-anchor="end" font-size="12" font-weight="600" fill="var(--s-ink)">' + esc(lang === 'ar' ? r.name_ar : r.name_en) + '</text>');
      svg.push('<rect x="' + padL + '" y="' + (y + 5) + '" width="' + barArea + '" height="16" rx="4" fill="var(--s-surface-alt)"/>');
      svg.push('<rect x="' + padL + '" y="' + (y + 5) + '" width="' + w.toFixed(1) + '" height="16" rx="4" fill="' + col + '"/>');
      svg.push('<text x="' + (W - 8) + '" y="' + (y + 18) + '" text-anchor="end" font-size="12" font-weight="700" fill="var(--s-ink)">' + r.saudiPct + '% (' + r.nitaqatBand + ')</text>');
    });
    svg.push('</svg>');
    container.innerHTML = svg.join('');
  }

  root.WorkforceCharts = {
    renderWaterfall: renderWaterfall,
    renderWaveLoads: renderWaveLoads,
    renderNitaqatGauge: renderNitaqatGauge,
    renderRetireCliff: renderRetireCliff,
    renderFamilyMatrix: renderFamilyMatrix,
    renderNitaqatBars: renderNitaqatBars
  };
}(typeof self !== 'undefined' ? self : this));
