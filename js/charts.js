(function (root) {
  'use strict';

  var uidSeq = 0;
  function uid(prefix) { return prefix + '_' + (++uidSeq); }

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

  function bandName(b, isAr) {
    if (!isAr) return b;
    if (b === 'Platinum') return 'بلاتيني';
    if (b === 'High Green') return 'أخضر مرتفع';
    if (b === 'Mid Green') return 'أخضر متوسط';
    if (b === 'Low Green') return 'أخضر منخفض';
    return b;
  }

  function renderWaterfall(container, model, lang) {
    if (!container) return;
    var isAr = lang === 'ar';
    var labels = root.WorkforceI18n.t(lang, 'wfLabels');
    var steps = model.waterfall;
    var peakVal = Math.max.apply(null, steps.map(function (st) { return Math.max(st.start, st.end); }).concat([model.kpis.grossTrainM]));
    var maxVal = Math.max(20, peakVal * 1.18);
    var W = 680, H = 310, padL = 48, padR = 20, padT = 34, padB = 64;
    var cw = W - padL - padR, ch = H - padT - padB, sw = cw / steps.length, bw = Math.min(58, sw * 0.62);
    function yPos(v) { return padT + ch - (Math.max(0, v) / maxVal) * ch; }

    var idSl = uid('wfSl'), idAm = uid('wfAm'), idBl = uid('wfBl'), idEm = uid('wfEm');
    var svg = [svgOpen(W, H, isAr ? 'شلال تعظيم ميزانية التدريب والعائد' : 'Training ROI Waterfall')];
    svg.push('<defs>' +
      '<linearGradient id="' + idSl + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--ch-slate)"/><stop offset="100%" stop-color="var(--ch-slate-deep)"/></linearGradient>' +
      '<linearGradient id="' + idAm + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#D97706"/><stop offset="100%" stop-color="#92400E"/></linearGradient>' +
      '<linearGradient id="' + idBl + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#3B82F6"/><stop offset="100%" stop-color="#1D4ED8"/></linearGradient>' +
      '<linearGradient id="' + idEm + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#10B981"/><stop offset="100%" stop-color="#047857"/></linearGradient>' +
    '</defs>');

    for (var g = 0; g <= 4; g++) {
      var gv = (maxVal / 4) * g, gy = yPos(gv);
      svg.push('<line x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + gy.toFixed(1) + '" stroke="var(--s-border)" stroke-dasharray="3,3"/>');
      svg.push('<text x="' + (padL - 8) + '" y="' + (gy + 4).toFixed(1) + '" text-anchor="end" font-size="12" fill="var(--s-muted)">' + Math.round(gv) + '</text>');
    }
    steps.forEach(function (st, idx) {
      var cx = padL + idx * sw + sw / 2, x = cx - bw / 2;
      var topY = yPos(Math.max(st.start, st.end)), botY = yPos(Math.min(st.start, st.end)), h = Math.max(4, botY - topY);
      var fill = 'url(#' + idSl + ')', tc = 'var(--s-ink)';
      if (st.type === 'delta') { fill = 'url(#' + idAm + ')'; tc = 'var(--s-warning)'; }
      else if (st.type === 'subtotal') { fill = 'url(#' + idBl + ')'; tc = 'var(--s-brand)'; }
      else if (st.type === 'plus' || st.type === 'final') { fill = 'url(#' + idEm + ')'; tc = 'var(--s-accent)'; }

      if (idx > 0) {
        var prev = steps[idx - 1], cy = yPos(prev.type === 'delta' ? prev.start : prev.end);
        svg.push('<line x1="' + (padL + (idx - 1) * sw + sw / 2 + bw / 2).toFixed(1) + '" y1="' + cy.toFixed(1) + '" x2="' + x.toFixed(1) + '" y2="' + cy.toFixed(1) + '" stroke="var(--s-border-strong)" stroke-dasharray="3,2"/>');
      }
      var lbl = labels[st.key] || st.key, sign = st.type === 'plus' ? '+' : '';
      svg.push('<g class="wf-group" tabindex="0" data-label="' + esc(lbl) + '" data-val="' + sign + st.value.toFixed(2) + '">');
      svg.push('<rect class="wf-bar" x="' + x.toFixed(1) + '" y="' + topY.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="5" fill="' + fill + '"/>');
      svg.push('<text x="' + cx.toFixed(1) + '" y="' + (topY - 8).toFixed(1) + '" text-anchor="middle" font-size="12" font-weight="700" fill="' + tc + '">' + sign + st.value.toFixed(1) + 'M</text>');
      var words = lbl.split(' '), l1 = words.slice(0, Math.ceil(words.length / 2)).join(' '), l2 = words.slice(Math.ceil(words.length / 2)).join(' ');
      svg.push('<text x="' + cx.toFixed(1) + '" y="' + (H - 36) + '" text-anchor="middle" font-size="12" font-weight="600" fill="var(--s-muted)">' + esc(l1) + '</text>');
      if (l2) svg.push('<text x="' + cx.toFixed(1) + '" y="' + (H - 18) + '" text-anchor="middle" font-size="12" font-weight="600" fill="var(--s-muted)">' + esc(l2) + '</text>');
      svg.push('</g>');
    });
    svg.push('</svg>');
    container.innerHTML = svg.join('');
    var sarTxt = isAr ? 'م.ر ' : 'SAR ';
    container.querySelectorAll('.wf-group').forEach(function (el) {
      el.addEventListener('mouseenter', function (ev) { showTooltip(ev, '<strong>' + esc(el.getAttribute('data-label')) + '</strong><br>' + sarTxt + esc(el.getAttribute('data-val')) + 'M'); });
      el.addEventListener('mousemove', moveTooltip); el.addEventListener('mouseleave', hideTooltip);
    });
  }

  function renderWaveLoads(container, model, lang) {
    if (!container) return;
    var isAr = lang === 'ar';
    var loads = model.placement.waveLoads;
    var maxSeats = Math.max(40, Math.max.apply(null, loads.map(function (w) { return w.seats; })) * 1.18);
    var W = 540, H = 310, padL = 30, padR = 210, padT = 30, padB = 56;
    var cw = W - padL - padR, ch = H - padT - padB, sw = cw / loads.length, bw = 46;
    var solved = model.simParams.conflictSolverOn;

    var svg = [svgOpen(W, H, isAr ? 'توزيع موجات التدريب وحلقة إزالة التعارضات' : 'Wave Loads and Conflict Elimination Ring')];
    loads.forEach(function (wl, idx) {
      var cx = padL + idx * sw + sw / 2, x = cx - bw / 2, bh = (wl.seats / maxSeats) * ch, y = padT + ch - bh;
      var fill = solved ? '#047857' : '#92400E';
      svg.push('<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw + '" height="' + bh.toFixed(1) + '" rx="5" fill="' + fill + '"/>');
      svg.push('<text x="' + cx.toFixed(1) + '" y="' + (y - 8).toFixed(1) + '" text-anchor="middle" font-size="12" font-weight="700" fill="var(--s-ink)">' + wl.seats + '</text>');
      svg.push('<text x="' + cx.toFixed(1) + '" y="' + (H - 30) + '" text-anchor="middle" font-size="12" font-weight="600" fill="var(--s-muted)">' + esc((isAr ? 'م' : 'W') + wl.wave) + '</text>');
    });

    var rx = 435, ry = 132, R = 64, circ = 2 * Math.PI * R;
    var resolvedPct = model.kpis.baseConflicts > 0 ? model.kpis.resolvedConflicts / model.kpis.baseConflicts : 1;
    svg.push('<circle cx="' + rx + '" cy="' + ry + '" r="' + R + '" fill="none" stroke="var(--s-surface-alt)" stroke-width="14"/>');
    svg.push('<circle cx="' + rx + '" cy="' + ry + '" r="' + R + '" fill="none" stroke="' + (solved ? '#047857' : '#B91C1C') + '" stroke-width="14" stroke-dasharray="' + (circ * resolvedPct).toFixed(1) + ' ' + circ.toFixed(1) + '" transform="rotate(-90 ' + rx + ' ' + ry + ')" stroke-linecap="round"/>');
    svg.push('<text x="' + rx + '" y="' + (ry + 2) + '" text-anchor="middle" font-size="18" font-weight="700" fill="var(--s-ink)">' + model.kpis.postConflicts + ' / ' + model.kpis.baseConflicts + '</text>');
    svg.push('<text x="' + rx + '" y="' + (ry + 22) + '" text-anchor="middle" font-size="12" font-weight="600" fill="var(--s-muted)">' + esc(isAr ? 'تعارضات' : 'Clashes') + '</text>');

    var foot = solved
      ? (isAr ? '0 تعارضات قيادية (المدير ≠ النائب)' : '0 Manager/Deputy Conflicts (100% Staggered)')
      : (isAr ? (model.kpis.baseConflicts + ' تعارضاً نشطاً في الجدولة') : (model.kpis.baseConflicts + ' Active Conflicts'));
    svg.push('<text x="' + (W / 2) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="12" font-weight="700" fill="' + (solved ? 'var(--s-accent)' : 'var(--s-danger)') + '">' + esc(foot) + '</text>');
    svg.push('</svg>');
    container.innerHTML = svg.join('');
  }

  function renderNitaqatGauge(container, model, lang) {
    if (!container) return;
    var isAr = lang === 'ar';
    var pct = model.kpis.saudiPct, tgt = model.simParams.saudiTargetPct;
    var W = 540, H = 290, cx = 270, cy = 175, R = 114;
    function pt(p) { var a = Math.PI - (Math.max(0, Math.min(100, p)) / 100) * Math.PI; return [cx + R * Math.cos(a), cy - R * Math.sin(a)]; }
    var pCur = pt(pct), pPlat = pt(75), pTgt = pt(tgt);

    var svg = [svgOpen(W, H, isAr ? 'مؤشر الامتثال لنطاقات السعودة' : 'Nitaqat Saudization Speedometer')];
    svg.push('<path d="M' + (cx - R) + ',' + cy + ' A' + R + ',' + R + ' 0 0,1 ' + (cx + R) + ',' + cy + '" fill="none" stroke="var(--s-surface-alt)" stroke-width="24" stroke-linecap="round"/>');
    svg.push('<path d="M' + (cx - R) + ',' + cy + ' A' + R + ',' + R + ' 0 0,1 ' + pCur[0].toFixed(1) + ',' + pCur[1].toFixed(1) + '" fill="none" stroke="#1D4ED8" stroke-width="24" stroke-linecap="round"/>');
    svg.push('<circle cx="' + pPlat[0].toFixed(1) + '" cy="' + pPlat[1].toFixed(1) + '" r="6" fill="#047857" stroke="#FFFFFF" stroke-width="2"/>');
    svg.push('<circle cx="' + pTgt[0].toFixed(1) + '" cy="' + pTgt[1].toFixed(1) + '" r="7" fill="#92400E" stroke="#FFFFFF" stroke-width="2"/>');

    svg.push('<text x="' + cx + '" y="' + (cy - 34) + '" text-anchor="middle" font-size="24" font-weight="700" fill="var(--s-ink)">' + pct.toFixed(1) + '%</text>');
    var bandSub = bandName(model.kpis.overallBand, isAr) + ' · ' + (isAr ? 'المستهدف ' : 'Target ') + tgt + '%';
    svg.push('<text x="' + cx + '" y="' + (cy - 10) + '" text-anchor="middle" font-size="12" font-weight="700" fill="var(--s-brand)">' + esc(bandSub) + '</text>');

    var bands = isAr
      ? [['منخفض <60%', '#B91C1C'], ['متوسط 60-67%', '#92400E'], ['مرتفع 68-74%', '#1D4ED8'], ['بلاتيني 75%+', '#047857']]
      : [['Low <60%', '#B91C1C'], ['Mid 60-67%', '#92400E'], ['High 68-74%', '#1D4ED8'], ['Platinum 75%+', '#047857']];
    bands.forEach(function (b, i) {
      var bx = 28 + i * 126;
      svg.push('<rect x="' + bx + '" y="220" width="116" height="32" rx="8" fill="var(--s-surface-alt)" stroke="' + b[1] + '"/>');
      svg.push('<text x="' + (bx + 58) + '" y="240" text-anchor="middle" font-size="12" font-weight="700" fill="var(--s-ink)">' + esc(b[0]) + '</text>');
    });
    svg.push('</svg>');
    container.innerHTML = svg.join('');
  }

  function renderRetireCliff(container, model, lang) {
    if (!container) return;
    var isAr = lang === 'ar';
    var k = model.kpis;
    var activeCut = model.simParams.retireCutoffMonths;
    var pts = [
      { m: isAr ? 'الآن' : 'Now', rawM: 0, cnt: 0, w: 0 },
      { m: isAr ? '12ش' : '12m', rawM: 12, cnt: k.retire12m, w: +(k.avoidedRetireWasteM * (k.retire12m / Math.max(1, k.retire36m))).toFixed(2) },
      { m: isAr ? '24ش' : '24m', rawM: 24, cnt: k.retire24m, w: +(k.avoidedRetireWasteM * (k.retire24m / Math.max(1, k.retire36m))).toFixed(2) },
      { m: isAr ? '36ش' : '36m', rawM: 36, cnt: k.retire36m, w: k.avoidedRetireWasteM }
    ];
    var W = 540, H = 290, padL = 52, padR = 72, padT = 30, padB = 46;
    var cw = W - padL - padR, ch = H - padT - padB;
    var maxC = Math.max(50, k.retire36m * 1.15);
    function xp(i) { return padL + (i / 3) * cw; }
    function yp(v) { return padT + ch - (v / maxC) * ch; }

    var idRet = uid('retArea');
    var svg = [svgOpen(W, H, isAr ? 'منحنى أفق التقاعد وتفادي الهدر' : 'Retirement Cliff Trajectory')];
    svg.push('<defs><linearGradient id="' + idRet + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#D97706" stop-opacity="0.35"/><stop offset="100%" stop-color="#D97706" stop-opacity="0.03"/></linearGradient></defs>');
    for (var g = 0; g <= 3; g++) {
      var gv = Math.round((maxC / 3) * g), gy = yp(gv);
      svg.push('<line x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + gy.toFixed(1) + '" stroke="var(--s-border)" stroke-dasharray="3,3"/>');
      svg.push('<text x="' + (padL - 8) + '" y="' + (gy + 4).toFixed(1) + '" text-anchor="end" font-size="12" fill="var(--s-muted)">' + gv + '</text>');
    }
    var p = pts.map(function (pt, i) { return (i === 0 ? 'M' : 'L') + xp(i).toFixed(1) + ',' + yp(pt.cnt).toFixed(1); }).join(' ');
    svg.push('<path d="' + p + ' L' + xp(3).toFixed(1) + ',' + (padT + ch) + ' L' + xp(0).toFixed(1) + ',' + (padT + ch) + ' Z" fill="url(#' + idRet + ')"/>');
    svg.push('<path d="' + p + '" fill="none" stroke="#92400E" stroke-width="3" stroke-linecap="round"/>');

    pts.forEach(function (pt, i) {
      var x = xp(i), y = yp(pt.cnt), isCut = (pt.rawM === activeCut);
      svg.push('<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (isCut ? 7 : 5) + '" fill="' + (isCut ? '#047857' : '#92400E') + '" stroke="#FFFFFF" stroke-width="2"/>');
      svg.push('<text x="' + x.toFixed(1) + '" y="' + (H - 14) + '" text-anchor="middle" font-size="12" font-weight="600" fill="var(--s-muted)">' + esc(pt.m) + '</text>');
      if (i > 0) svg.push('<text x="' + x.toFixed(1) + '" y="' + (y - 11).toFixed(1) + '" text-anchor="middle" font-size="12" font-weight="700" fill="var(--s-ink)">' + pt.cnt + '</text>');
    });
    svg.push('<rect x="' + (W - padR + 6) + '" y="' + (yp(k.retire36m) - 12).toFixed(1) + '" width="62" height="24" rx="12" fill="#92400E"/><text x="' + (W - padR + 37) + '" y="' + (yp(k.retire36m) + 4).toFixed(1) + '" text-anchor="middle" font-size="12" font-weight="700" fill="#FFFFFF">' + k.avoidedRetireWasteM.toFixed(1) + 'M</text>');

    svg.push('<g class="xhair" style="opacity:0;pointer-events:none;">' +
      '<line class="xh-line" x1="0" y1="' + padT + '" x2="0" y2="' + (padT + ch) + '" stroke="var(--s-ink)" stroke-dasharray="4,3" stroke-opacity="0.55"/>' +
      '<circle class="xh-dot" cx="0" cy="0" r="6" fill="#92400E" stroke="#FFFFFF" stroke-width="2"/>' +
    '</g>');
    svg.push('<rect class="xh-hit" x="' + padL + '" y="' + padT + '" width="' + cw + '" height="' + ch + '" fill="transparent" style="cursor:crosshair;"/>');
    svg.push('</svg>');
    container.innerHTML = svg.join('');

    var hit = container.querySelector('.xh-hit'), xg = container.querySelector('.xhair'), xLine = container.querySelector('.xh-line'), dot = container.querySelector('.xh-dot'), svgEl = container.querySelector('svg');
    if (hit && svgEl) {
      hit.addEventListener('mousemove', function (ev) {
        var r = svgEl.getBoundingClientRect();
        var mx = ((ev.clientX - r.left) / r.width) * W;
        var ratio = Math.max(0, Math.min(1, (mx - padL) / cw));
        var idx = Math.round(ratio * (pts.length - 1));
        var px = xp(idx), py = yp(pts[idx].cnt);
        xg.style.opacity = '1';
        xLine.setAttribute('x1', px.toFixed(1)); xLine.setAttribute('x2', px.toFixed(1));
        dot.setAttribute('cx', px.toFixed(1)); dot.setAttribute('cy', py.toFixed(1));
        var hdr = isAr ? (pts[idx].m + ' · أفق التقاعد') : (pts[idx].m + ' Cutoff Horizon');
        var l1 = isAr ? 'المتقاعدون: ' + pts[idx].cnt + ' موظف' : 'Exiting Staff: ' + pts[idx].cnt + ' HC';
        var l2 = isAr ? 'الميزانية الموجهة: ' + pts[idx].w.toFixed(2) + 'م م.ر' : 'Redirected Spend: SAR ' + pts[idx].w.toFixed(2) + 'M';
        showTooltip(ev, '<strong>' + esc(hdr) + '</strong><br>' + l1 + '<br>' + l2);
      });
      hit.addEventListener('mouseleave', function () { xg.style.opacity = '0'; hideTooltip(); });
    }
  }

  function renderWorkforceSankey(container, model, allRegions, lang, activeBand, onSelectBand) {
    if (!container) return;
    var interactive = typeof onSelectBand === 'function';
    var isAr = lang === 'ar';
    var sarUnit = isAr ? 'م.ر ' : 'SAR ';
    var regs = allRegions || model.regions || [];
    var cut = model.simParams ? model.simParams.retireCutoffMonths : 36;
    var bandOrder = [
      { key: 'Platinum', en: 'Platinum (75%+)', ar: 'بلاتيني (75%+)', col: '#047857' },
      { key: 'High Green', en: 'High Green (68–74%)', ar: 'أخضر مرتفع (68–74%)', col: '#1D4ED8' },
      { key: 'Mid Green', en: 'Mid Green (60–67%)', ar: 'أخضر متوسط (60–67%)', col: '#92400E' },
      { key: 'Low Green', en: 'Low Green (<60%)', ar: 'أخضر منخفض (<60%)', col: '#B91C1C' }
    ];
    var bData = [];
    bandOrder.forEach(function (bd) {
      var list = regs.filter(function (r) { return r.nitaqatBand === bd.key; });
      if (!list.length) return;
      var bud = 0, waste = 0, hc = 0;
      list.forEach(function (r) {
        bud += r.trainingBudgetM;
        hc += r.headcount;
        waste += (cut === 12 ? r.retireWaste12mM : (cut === 24 ? r.retireWaste24mM : r.retireWaste36mM));
      });
      var act = Math.max(0, bud - waste);
      bData.push({ key: bd.key, col: bd.col, label: isAr ? bd.ar : bd.en, bud: bud, act: act, waste: waste, hc: hc });
    });

    var totBud = Math.max(1, bData.reduce(function (s, b) { return s + b.bud; }, 0));
    var totAct = bData.reduce(function (s, b) { return s + b.act; }, 0);
    var totWaste = bData.reduce(function (s, b) { return s + b.waste; }, 0);

    var W = 920, H = 290, lx = 185, mx = 455, rx = 720, nw = 20;
    var scale = 188 / totBud;

    var bPos = {}, cy = 22;
    bData.forEach(function (b) {
      var bh = Math.max(22, b.bud * scale);
      bPos[b.key] = { y: cy, h: bh, cur: cy, b: b };
      cy += bh + 16;
    });

    var midNodes = [
      { key: 'act', label: isAr ? 'تدريب الموظفين النشطين' : 'Active Talent Training', val: totAct, col: '#1D4ED8' },
      { key: 'waste', label: isAr ? 'أفق التقاعد المضبوط' : 'Pre-Retirement Gated', val: totWaste, col: '#92400E' }
    ];
    var mPos = {}, cyM = 28;
    midNodes.forEach(function (m) {
      var bh = Math.max(22, m.val * scale);
      mPos[m.key] = { y: cyM, h: bh, inCur: cyM, outCur: cyM, m: m };
      cyM += bh + 28;
    });

    var outNodes = [
      { key: 'opt', label: isAr ? 'ميزانية التطوير المحسَّنة' : 'Optimized Upskilling Pool', val: totAct, col: '#1D4ED8' },
      { key: 'redir', label: isAr ? 'توجيه لنقل المعرفة' : 'Redirected Handover Pool', val: totWaste, col: '#047857' }
    ];
    var oPos = {}, cyO = 28;
    outNodes.forEach(function (o) {
      var bh = Math.max(22, o.val * scale);
      oPos[o.key] = { y: cyO, h: bh, cur: cyO, o: o };
      cyO += bh + 28;
    });

    function ribbon(x0, y0, h0, x1, y1, h1, col, op) {
      var mx1 = x0 + (x1 - x0) * 0.45, mx2 = x1 - (x1 - x0) * 0.45;
      return '<path d="M' + x0.toFixed(1) + ',' + y0.toFixed(1) + ' C' + mx1.toFixed(1) + ',' + y0.toFixed(1) + ' ' + mx2.toFixed(1) + ',' + y1.toFixed(1) + ' ' + x1.toFixed(1) + ',' + y1.toFixed(1) +
        ' L' + x1.toFixed(1) + ',' + (y1 + h1).toFixed(1) + ' C' + mx2.toFixed(1) + ',' + (y1 + h1).toFixed(1) + ' ' + mx1.toFixed(1) + ',' + (y0 + h0).toFixed(1) + ' ' + x0.toFixed(1) + ',' + (y0 + h0).toFixed(1) + ' Z" fill="' + col + '" fill-opacity="' + op + '"/>';
    }

    var svg = [svgOpen(W, H, isAr ? 'خريطة تدفق ميزانية التدريب ونطاقات' : 'Training Budget & Nitaqat Flow Sankey')];
    bData.forEach(function (b) {
      var bp = bPos[b.key], isDim = activeBand && activeBand !== 'ALL' && activeBand !== b.key;
      var op = isDim ? 0.14 : 0.34;
      [['act', b.act, '#1D4ED8'], ['waste', b.waste, '#92400E']].forEach(function (seg) {
        if (seg[1] <= 0.05) return;
        var mp = mPos[seg[0]], rh = Math.max(2.5, seg[1] * scale);
        svg.push(ribbon(lx + nw, bp.cur, rh, mx, mp.inCur, rh, seg[2], op));
        bp.cur += rh; mp.inCur += rh;
      });
    });

    [['act', 'opt', '#1D4ED8'], ['waste', 'redir', '#047857']].forEach(function (pair) {
      var mp = mPos[pair[0]], op = oPos[pair[1]];
      svg.push(ribbon(mx + nw, mp.outCur, mp.h, rx, op.cur, op.h, pair[2], 0.34));
    });

    bData.forEach(function (b) {
      var bp = bPos[b.key], isAct = activeBand === b.key;
      var attr = interactive ? ' tabindex="0" role="button" style="cursor:pointer;"' : '';
      svg.push('<g class="sk-band" data-band="' + esc(b.key) + '"' + attr + '>');
      svg.push('<rect x="' + lx + '" y="' + bp.y.toFixed(1) + '" width="' + nw + '" height="' + bp.h.toFixed(1) + '" rx="4" fill="' + b.col + '"' + (isAct ? ' stroke="var(--s-ink)" stroke-width="2.5"' : '') + '/>');
      svg.push('<text x="' + (lx - 10) + '" y="' + (bp.y + bp.h / 2 - 2).toFixed(1) + '" text-anchor="end" font-size="12" font-weight="700" fill="var(--s-ink)">' + esc(b.label) + '</text>');
      svg.push('<text x="' + (lx - 10) + '" y="' + (bp.y + bp.h / 2 + 14).toFixed(1) + '" text-anchor="end" font-size="12" fill="var(--s-muted)">' + esc(sarUnit) + b.bud.toFixed(1) + 'M (' + b.hc + ')</text>');
      svg.push('</g>');
    });

    midNodes.forEach(function (m) {
      var mp = mPos[m.key], my = mp.y + mp.h / 2;
      svg.push('<rect x="' + mx + '" y="' + mp.y.toFixed(1) + '" width="' + nw + '" height="' + mp.h.toFixed(1) + '" rx="4" fill="' + m.col + '"/>');
      svg.push('<rect x="' + (mx + nw / 2 - 90) + '" y="' + (my - 18).toFixed(1) + '" width="180" height="36" rx="6" fill="var(--s-surface)" fill-opacity="0.95" stroke="var(--s-border-strong)"/>');
      svg.push('<text x="' + (mx + nw / 2) + '" y="' + (my - 3).toFixed(1) + '" text-anchor="middle" font-size="12" font-weight="700" fill="var(--s-ink)">' + esc(m.label) + '</text>');
      svg.push('<text x="' + (mx + nw / 2) + '" y="' + (my + 13).toFixed(1) + '" text-anchor="middle" font-size="12" font-weight="700" fill="var(--s-muted)">' + esc(sarUnit) + m.val.toFixed(1) + 'M (' + Math.round((m.val / totBud) * 100) + '%)</text>');
    });

    outNodes.forEach(function (o) {
      var op = oPos[o.key], oy = op.y + op.h / 2;
      svg.push('<rect x="' + rx + '" y="' + op.y.toFixed(1) + '" width="' + nw + '" height="' + op.h.toFixed(1) + '" rx="4" fill="' + o.col + '"/>');
      svg.push('<text x="' + (rx + nw + 10) + '" y="' + (oy - 2).toFixed(1) + '" text-anchor="start" font-size="12" font-weight="700" fill="var(--s-ink)">' + esc(o.label) + '</text>');
      svg.push('<text x="' + (rx + nw + 10) + '" y="' + (oy + 14).toFixed(1) + '" text-anchor="start" font-size="12" font-weight="700" fill="' + (o.key === 'redir' ? 'var(--s-accent)' : 'var(--s-brand)') + '">' + esc(sarUnit) + o.val.toFixed(1) + 'M (' + Math.round((o.val / totBud) * 100) + '%)</text>');
    });

    svg.push('</svg>');
    container.innerHTML = svg.join('');
    if (interactive) {
      container.querySelectorAll('.sk-band').forEach(function (el) {
        el.addEventListener('click', function () { onSelectBand(el.getAttribute('data-band')); });
        el.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); onSelectBand(el.getAttribute('data-band')); } });
      });
    }
  }

  function renderFamilyMatrix(container, model, lang) {
    if (!container) return;
    var isAr = lang === 'ar';
    var sarUnit = isAr ? 'م.ر ' : 'SAR ';
    var exitsWord = isAr ? 'متقاعد' : 'exits';
    var fams = (model.families || []).slice().sort(function (a, b) { return b.retireWaste36mM - a.retireWaste36mM; });
    var maxHc = Math.max(100, Math.max.apply(null, fams.map(function (f) { return f.headcount; })));
    var W = 740, rowH = 42, padL = 225, padR = 190, padT = 16, H = padT + fams.length * rowH + 14;
    var barArea = W - padL - padR;

    var svg = [svgOpen(W, H, isAr ? 'مصفوفة العائلات الوظيفية والتقاعد' : 'Job Family Exposure Matrix')];
    fams.forEach(function (f, i) {
      var y = padT + i * rowH, bw = (f.headcount / maxHc) * barArea, saudiW = bw * (f.saudiPct / 100);
      var nm = isAr ? f.name_ar : f.name_en;
      if (nm.length > 26) nm = nm.slice(0, 24) + '…';
      svg.push('<text x="' + (padL - 10) + '" y="' + (y + 22) + '" text-anchor="end" font-size="12" font-weight="600" fill="var(--s-ink)">' + esc(nm) + '</text>');
      svg.push('<rect x="' + padL + '" y="' + (y + 8) + '" width="' + bw.toFixed(1) + '" height="18" rx="4" fill="var(--s-surface-alt)"/>');
      svg.push('<rect x="' + padL + '" y="' + (y + 8) + '" width="' + saudiW.toFixed(1) + '" height="18" rx="4" fill="#1D4ED8"/>');
      svg.push('<text x="' + (W - 8) + '" y="' + (y + 22) + '" text-anchor="end" font-size="12" font-weight="700" fill="var(--s-ink)">' + f.headcount + ' · ' + f.retire36m + ' ' + exitsWord + ' · ' + sarUnit + f.retireWaste36mM.toFixed(2) + 'M</text>');
    });
    svg.push('</svg>');
    container.innerHTML = svg.join('');
  }

  function renderNitaqatBars(container, model, lang) {
    if (!container) return;
    var isAr = lang === 'ar';
    var regs = model.regions.slice().sort(function (a, b) { return b.saudiPct - a.saudiPct; });
    if (!regs.length) {
      container.innerHTML = '<div class="empty-state-cell">' + esc(root.WorkforceI18n.t(lang, 'emptyState')) + '</div>';
      return;
    }
    var W = 740, rowH = 36, padL = 160, padR = 166, padT = 18;
    var H = padT + regs.length * rowH + 28, barArea = W - padL - padR;

    var svg = [svgOpen(W, H, isAr ? 'مؤشر السعودة ونطاقات حسب المنطقة' : '10-Region Nitaqat Compliance')];
    var platX = padL + 0.75 * barArea;
    svg.push('<line x1="' + platX.toFixed(1) + '" y1="8" x2="' + platX.toFixed(1) + '" y2="' + (H - 22) + '" stroke="#047857" stroke-width="2" stroke-dasharray="4,3"/>');
    svg.push('<text x="' + platX.toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle" font-size="12" font-weight="700" fill="var(--s-accent)">' + esc(isAr ? 'البلاتيني 75%' : 'Platinum 75%') + '</text>');
    regs.forEach(function (r, idx) {
      var y = padT + idx * rowH, w = (r.saudiPct / 100) * barArea;
      var col = r.saudiPct >= 75 ? '#047857' : (r.saudiPct >= 68 ? '#1D4ED8' : (r.saudiPct >= 60 ? '#92400E' : '#B91C1C'));
      svg.push('<text x="' + (padL - 8) + '" y="' + (y + 18) + '" text-anchor="end" font-size="12" font-weight="600" fill="var(--s-ink)">' + esc(isAr ? r.name_ar : r.name_en) + '</text>');
      svg.push('<rect x="' + padL + '" y="' + (y + 5) + '" width="' + barArea + '" height="16" rx="4" fill="var(--s-surface-alt)"/>');
      svg.push('<rect x="' + padL + '" y="' + (y + 5) + '" width="' + w.toFixed(1) + '" height="16" rx="4" fill="' + col + '"/>');
      svg.push('<text x="' + (W - 8) + '" y="' + (y + 18) + '" text-anchor="end" font-size="12" font-weight="700" fill="var(--s-ink)">' + r.saudiPct + '% (' + esc(bandName(r.nitaqatBand, isAr)) + ')</text>');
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
    renderNitaqatBars: renderNitaqatBars,
    renderWorkforceSankey: renderWorkforceSankey
  };
}(typeof self !== 'undefined' ? self : this));
