(function (root) {
  'use strict';

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function showTooltip(evt, htmlContent) {
    var tip = document.getElementById('chartTooltip');
    if (!tip) return;
    tip.innerHTML = htmlContent;
    tip.classList.add('visible');
    tip.setAttribute('aria-hidden', 'false');
    moveTooltip(evt);
  }

  function moveTooltip(evt) {
    var tip = document.getElementById('chartTooltip');
    if (!tip) return;
    var x = evt.clientX + 14;
    var y = evt.clientY + 14;
    if (x + 270 > window.innerWidth) x = Math.max(8, evt.clientX - 260);
    if (y + 110 > window.innerHeight) y = Math.max(8, evt.clientY - 100);
    tip.style.left = x + 'px';
    tip.style.top = y + 'px';
  }

  function hideTooltip() {
    var tip = document.getElementById('chartTooltip');
    if (!tip) return;
    tip.classList.remove('visible');
    tip.setAttribute('aria-hidden', 'true');
  }

  function renderWaterfall(container, model, lang) {
    var labels = root.WorkforceI18n.t(lang, 'wfLabels');
    var steps = model.waterfall;
    var maxVal = Math.max(20, (model.kpis.grossTrainM || 45) * 1.15);
    steps.forEach(function (s) { maxVal = Math.max(maxVal, s.end * 1.12); });

    var W = 720, H = 310;
    var padL = 48, padR = 20, padT = 32, padB = 64;
    var cw = W - padL - padR, ch = H - ptOr(padT) - padB;
    function ptOr(x) { return x; }
    var sw = cw / steps.length;
    var bw = Math.min(64, sw * 0.62);

    function yPos(v) { return padT + ch - (Math.max(0, v) / maxVal) * ch; }

    var svg = ['<svg viewBox="0 0 ' + W + ' ' + H + '" dir="ltr" style="direction:ltr;unicode-bidi:isolate;" role="img" aria-label="Training ROI Waterfall">'];
    for (var g = 0; g <= 4; g++) {
      var gv = (maxVal / 4) * g;
      var gy = yPos(gv);
      svg.push('<line x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + gy.toFixed(1) + '" stroke="#E2E8F0" stroke-dasharray="3,3"/>');
      svg.push('<text x="' + (padL - 8) + '" y="' + (gy + 4).toFixed(1) + '" text-anchor="end" font-size="10.5" fill="#64748B">' + gv.toFixed(0) + '</text>');
    }

    steps.forEach(function (st, idx) {
      var cx = padL + idx * sw + sw / 2;
      var x = cx - bw / 2;
      var topY = yPos(Math.max(st.start, st.end));
      var botY = yPos(Math.min(st.start, st.end));
      var h = Math.max(3, botY - topY);

      var fill = '#1E293B';
      if (st.type === 'delta') fill = '#B45309';
      else if (st.type === 'subtotal') fill = '#1D4ED8';
      else if (st.type === 'plus') fill = '#059669';
      else if (st.type === 'final') fill = '#047857';

      if (idx > 0) {
        var prev = steps[idx - 1];
        var prevEnd = prev.type === 'delta' ? prev.start : prev.end;
        var cy = yPos(prevEnd);
        var prevX = padL + (idx - 1) * sw + sw / 2 + bw / 2;
        svg.push('<line x1="' + prevX.toFixed(1) + '" y1="' + cy.toFixed(1) + '" x2="' + x.toFixed(1) + '" y2="' + cy.toFixed(1) + '" stroke="#94A3B8" stroke-dasharray="3,2"/>');
      }

      var lbl = labels[st.key] || st.key;
      var sign = st.type === 'plus' ? '+' : '';
      svg.push('<g class="wf-group" tabindex="0" data-label="' + esc(lbl) + '" data-val="' + sign + st.value.toFixed(2) + '" style="cursor:pointer;">');
      svg.push('<rect class="wf-bar" x="' + x.toFixed(1) + '" y="' + topY.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="4" fill="' + fill + '"/>');
      svg.push('<text x="' + cx.toFixed(1) + '" y="' + (topY - 7).toFixed(1) + '" text-anchor="middle" font-size="11.5" font-weight="700" fill="' + fill + '">' + sign + st.value.toFixed(1) + 'M</text>');

      var words = lbl.split(' ');
      var l1 = words.slice(0, Math.ceil(words.length / 2)).join(' ');
      var l2 = words.slice(Math.ceil(words.length / 2)).join(' ');
      svg.push('<text x="' + cx.toFixed(1) + '" y="' + (H - 36) + '" text-anchor="middle" font-size="10.5" font-weight="600" fill="#334155">' + esc(l1) + '</text>');
      if (l2) svg.push('<text x="' + cx.toFixed(1) + '" y="' + (H - 22) + '" text-anchor="middle" font-size="10.5" font-weight="600" fill="#334155">' + esc(l2) + '</text>');
      svg.push('</g>');
    });
    svg.push('</svg>');
    container.innerHTML = svg.join('');

    container.querySelectorAll('.wf-group').forEach(function (el) {
      el.addEventListener('mouseenter', function (ev) {
        showTooltip(ev, '<strong>' + esc(el.getAttribute('data-label')) + '</strong><br>SAR ' + esc(el.getAttribute('data-val')) + 'M');
      });
      el.addEventListener('mousemove', moveTooltip);
      el.addEventListener('mouseleave', hideTooltip);
    });
  }

  function renderWaveLoads(container, model, lang) {
    var loads = model.placement.waveLoads;
    var maxSeats = Math.max(40, Math.max.apply(null, loads.map(function (w) { return w.seats; })) * 1.18);
    var W = 500, H = 318, padL = 48, padR = 20, padT = 28, padB = 56;
    var cw = W - padL - padR, ch = H - padT - padB;
    var sw = cw / loads.length, bw = 54;
    var solved = model.simParams.conflictSolverOn;

    var svg = ['<svg viewBox="0 0 ' + W + ' ' + H + '" dir="ltr" style="direction:ltr;unicode-bidi:isolate;" role="img" aria-label="Wave Loads">'];
    loads.forEach(function (wl, idx) {
      var cx = padL + idx * sw + sw / 2;
      var x = cx - bw / 2;
      var bh = (wl.seats / maxSeats) * ch;
      var y = padT + ch - bh;
      var fill = solved ? '#059669' : '#B45309';
      svg.push('<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw + '" height="' + bh.toFixed(1) + '" rx="5" fill="' + fill + '"/>');
      svg.push('<text x="' + cx.toFixed(1) + '" y="' + (y - 7).toFixed(1) + '" text-anchor="middle" font-size="11.5" font-weight="700" fill="' + fill + '">' + wl.seats + '</text>');
      svg.push('<text x="' + cx.toFixed(1) + '" y="' + (H - 30) + '" text-anchor="middle" font-size="11.5" font-weight="600" fill="#1E293B">Wave ' + wl.wave + '</text>');
    });
    var foot = solved
      ? (lang === 'ar' ? '0 تعارضات قيادية (المدير ≠ النائب)' : '0 Manager/Deputy Conflicts (100% Staggered)')
      : (lang === 'ar' ? model.kpis.baseConflicts + ' تعارضاً قيادياً نشطاً' : model.kpis.baseConflicts + ' Simultaneous Absence Conflicts Active');
    svg.push('<text x="' + (W / 2) + '" y="' + (H - 10) + '" text-anchor="middle" font-size="10.5" font-weight="700" fill="' + (solved ? '#059669' : '#B91C1C') + '">' + esc(foot) + '</text>');
    svg.push('</svg>');
    container.innerHTML = svg.join('');
  }

  function renderNitaqatBars(container, model, lang) {
    var regs = model.regions.slice().sort(function (a, b) { return b.saudiPct - a.saudiPct; });
    var W = 740, rowH = 34, padL = 148, padR = 138, padT = 18;
    var H = padT + regs.length * rowH + 26;
    var barArea = W - padL - padR;

    var svg = ['<svg viewBox="0 0 ' + W + ' ' + H + '" dir="ltr" style="direction:ltr;unicode-bidi:isolate;" role="img" aria-label="10-Region Nitaqat Compliance">'];
    var platX = padL + 0.75 * barArea;
    svg.push('<line x1="' + platX.toFixed(1) + '" y1="8" x2="' + platX.toFixed(1) + '" y2="' + (H - 22) + '" stroke="#059669" stroke-width="2" stroke-dasharray="4,3"/>');
    svg.push('<text x="' + platX.toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle" font-size="10.5" font-weight="700" fill="#059669">Platinum 75%</text>');

    regs.forEach(function (r, idx) {
      var y = padT + idx * rowH;
      var w = (r.saudiPct / 100) * barArea;
      var col = r.saudiPct >= 75 ? '#059669' : (r.saudiPct >= 68 ? '#1D4ED8' : (r.saudiPct >= 60 ? '#B45309' : '#B91C1C'));
      var nm = lang === 'ar' ? r.name_ar : r.name_en;
      svg.push('<text x="' + (padL - 8) + '" y="' + (y + 18) + '" text-anchor="end" font-size="11.5" font-weight="600" fill="#0F172A">' + esc(nm) + '</text>');
      svg.push('<rect x="' + padL + '" y="' + (y + 5) + '" width="' + barArea + '" height="16" rx="4" fill="#F1F5F9"/>');
      svg.push('<rect x="' + padL + '" y="' + (y + 5) + '" width="' + w.toFixed(1) + '" height="16" rx="4" fill="' + col + '"/>');
      svg.push('<text x="' + (W - 8) + '" y="' + (y + 17) + '" text-anchor="end" font-size="11" font-weight="700" fill="' + col + '">' + r.saudiPct + '% (' + r.nitaqatBand + ')</text>');
    });
    svg.push('</svg>');
    container.innerHTML = svg.join('');
  }

  root.WorkforceCharts = {
    renderWaterfall: renderWaterfall,
    renderWaveLoads: renderWaveLoads,
    renderNitaqatBars: renderNitaqatBars
  };
}(typeof self !== 'undefined' ? self : this));
