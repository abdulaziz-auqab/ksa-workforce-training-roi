(function (root) {
  'use strict';

  var data = root.WORKFORCE_DATA;
  var Engine = root.WorkforceEngine;
  var I18n = root.WorkforceI18n;
  var Charts = root.WorkforceCharts;

  var savedTheme = 'light';
  try { savedTheme = localStorage.getItem('wf_theme') || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); } catch (e) {}

  var state = {
    lang: 'en',
    theme: savedTheme,
    tab: 'overview',
    filters: { regionId: 'ALL', band: 'ALL', search: '' },
    sim: { saudiTargetPct: 74, retireCutoffMonths: 36, conflictSolverOn: true, reallocationLiftPct: 22 }
  };

  var REGION_CITIES = {
    R01: 'الرياض', R02: 'الدمام', R03: 'جدة', R04: 'مكة', R05: 'بريدة',
    R06: 'المدينة المنورة', R07: 'أبها', R08: 'تبوك', R09: 'حائل', R10: 'جيزان'
  };
  var earthHero = null, presentIdx = 0;
  var ACADEMY_ARCS = [
    { from: [24.7136, 46.6753], to: [26.3260, 43.9750], col: '#60A5FA' },
    { from: [24.7136, 46.6753], to: [27.5114, 41.7208], col: '#60A5FA' },
    { from: [24.7136, 46.6753], to: [26.4207, 50.0888], col: '#34D399' },
    { from: [21.4858, 39.1925], to: [21.3891, 39.8579], col: '#60A5FA' },
    { from: [21.4858, 39.1925], to: [24.5247, 39.5692], col: '#60A5FA' },
    { from: [21.4858, 39.1925], to: [28.3835, 36.5662], col: '#34D399' },
    { from: [21.4858, 39.1925], to: [18.2164, 42.5053], col: '#34D399' },
    { from: [21.4858, 39.1925], to: [16.8892, 42.5511], col: '#60A5FA' }
  ];

  function t(k) { return I18n.t(state.lang, k); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function field(obj, base) { return obj[base + '_' + state.lang] || obj[base + '_en'] || ''; }

  function applyTheme(th) {
    state.theme = th;
    document.documentElement.setAttribute('data-theme', th);
    try { localStorage.setItem('wf_theme', th); } catch (e) {}
    var btn = document.getElementById('btnThemeToggle');
    if (btn) btn.textContent = th === 'dark' ? t('themeLight') : t('themeDark');
  }

  function buildGlobeEvents(model) {
    return (model.regions || []).map(function (r) {
      return {
        id: r.id,
        city: REGION_CITIES[r.id] || 'الرياض',
        title: (state.lang === 'ar' ? r.name_ar : r.name_en) + ' · ' + r.saudiPct + '%',
        sub: r.headcount + ' staff · ' + r.nitaqatBand + ' · ' + r.retire36m + ' exits'
      };
    });
  }

  function drawAcademyArcs(proj, w, h) {
    var svg = document.getElementById('academyArcsSvg');
    if (!svg || !proj) return;
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    var out = ['<defs><filter id="acGlow"><feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>'];
    ACADEMY_ARCS.forEach(function (arc) {
      var a = proj(arc.from[0], arc.from[1]), b = proj(arc.to[0], arc.to[1]);
      if (!a || !b || a.z < 0.08 || b.z < 0.08) return;
      var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 - Math.hypot(b.x - a.x, b.y - a.y) * 0.22;
      out.push('<path d="M' + a.x.toFixed(1) + ',' + a.y.toFixed(1) + ' Q' + mx.toFixed(1) + ',' + my.toFixed(1) + ' ' + b.x.toFixed(1) + ',' + b.y.toFixed(1) + '" fill="none" stroke="' + arc.col + '" stroke-width="2" stroke-opacity="0.82" filter="url(#acGlow)"/>');
    });
    svg.innerHTML = out.join('');
  }

  function initGlobe(model) {
    var host = document.getElementById('earthGlobe');
    if (!host || !root.EarthHero) return;
    earthHero = root.EarthHero.create(host, {
      assets: 'assets/earth/',
      view: 'ksa', mode: 'day', border: true, cities: 'major',
      labels: true, drag: true, wheel: false, intro: 'subtle', pulse: true,
      poster: 'assets/hero-workforce-riyadh.jpg',
      events: buildGlobeEvents(model),
      onProject: drawAcademyArcs,
      onEvent: function (ev) {
        if (!ev) return;
        state.filters.regionId = state.filters.regionId === ev.id ? 'ALL' : ev.id;
        document.getElementById('filterRegion').value = state.filters.regionId;
        if (earthHero) { earthHero.go(ev.city); earthHero.select(ev.id); }
        renderAll();
      }
    });
    if (!earthHero || !earthHero.ok) { earthHero = null; return; }
    earthHero.fly(function (w, h) {
      return { lat: 24.2, lon: 44.6, r: Math.max(w, h) * 0.56, cx: w * 0.50, cy: h * 0.54 };
    }, 0);
  }

  function sparkSvg(vals, strokeCol) {
    var w = 140, h = 26, maxV = Math.max.apply(null, vals) || 1, minV = Math.min.apply(null, vals), span = Math.max(0.1, maxV - minV);
    var d = vals.map(function (v, idx) {
      var x = (idx / Math.max(1, vals.length - 1)) * (w - 4) + 2;
      var y = h - 3 - ((v - minV) / span) * (h - 6);
      return (idx === 0 ? 'M' : 'L') + x.toFixed(1) + ',' + y.toFixed(1);
    }).join(' ');
    return '<svg class="kpi-spark" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true"><path d="' + d + ' L' + (w - 2) + ',' + (h - 2) + ' L2,' + (h - 2) + ' Z" fill="' + strokeCol + '" fill-opacity="0.14"/><path d="' + d + '" fill="none" stroke="' + strokeCol + '" stroke-width="2" stroke-linecap="round"/></svg>';
  }

  function populateSelects() {
    var rSel = document.getElementById('filterRegion'), rp = state.filters.regionId;
    rSel.innerHTML = '<option value="ALL">' + esc(t('allRegions')) + '</option>' +
      data.regions.map(function (r) { return '<option value="' + r.id + '">' + esc(r.id + ' · ' + field(r, 'name')) + '</option>'; }).join('');
    rSel.value = rp;
    var bSel = document.getElementById('filterBand'), bp = state.filters.band;
    bSel.innerHTML = '<option value="ALL">' + esc(t('allBands')) + '</option>' +
      ['Platinum', 'High Green', 'Mid Green', 'Low Green'].map(function (b) { return '<option value="' + b + '">' + b + '</option>'; }).join('');
    bSel.value = bp;
  }

  function applyTranslations() {
    document.documentElement.lang = state.lang;
    document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
    document.getElementById('appTitle').textContent = field(data.meta, 'title');
    document.getElementById('appSubtitle').textContent = field(data.meta, 'subtitle');
    document.getElementById('syntheticBadge').textContent = t('syntheticBadge');
    document.getElementById('btnLangToggle').textContent = t('btnLang');
    document.getElementById('btnThemeToggle').textContent = state.theme === 'dark' ? t('themeLight') : t('themeDark');
    document.getElementById('trustUpdated').textContent = state.lang === 'ar' ? 'آخر تحديث: 2026-12-13' : 'Last updated: 2026-12-13';
    document.getElementById('trustSource').textContent = state.lang === 'ar' ? 'المصدر: بيانات محاكاة استرشادية (5,000 موظف · 250 وحدة)' : 'Source: Illustrative / Synthetic KSA Dataset (5,000 Staff · 250 Units)';
    document.getElementById('trustCadence').textContent = state.lang === 'ar' ? 'الدورية: مراجعة ربع سنوية · نطاقات وLMS' : 'Cadence: Quarterly HR Ops SteerCo · Nitaqat & LMS';
    document.getElementById('btnExportCsv').textContent = state.lang === 'ar' ? 'تنزيل CSV' : 'Download CSV';
    document.getElementById('footerDisclaimer').textContent = field(data.meta, 'disclaimer');
    document.getElementById('filterSearch').placeholder = state.lang === 'ar' ? 'ابحث مثل الرياض أو Platinum...' : 'Search Riyadh, Jeddah, Platinum...';
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var v = t(el.getAttribute('data-i18n'));
      if (typeof v === 'string') el.textContent = v;
    });
    populateSelects();
  }

  function bandBadge(b) {
    var cls = b === 'Platinum' ? 'badge-emerald' : (b === 'High Green' ? 'badge-sapphire' : (b === 'Mid Green' ? 'badge-amber' : 'badge-red'));
    return '<span class="badge ' + cls + '">' + esc(b) + '</span>';
  }

  function renderKpis(model) {
    var k = model.kpis;
    var activeRetire = state.sim.retireCutoffMonths === 12 ? k.retire12m : (state.sim.retireCutoffMonths === 24 ? k.retire24m : k.retire36m);
    var cards = [
      { label: t('kpiWorkforce'), unit: 'HC', num: String(k.headcount), cls: 'sapphire', sub: t('kpiWorkforceSub'), right: k.saudiPct + '% (' + k.overallBand + ')', sp: [4400, 4600, 4750, 4880, 4940, k.headcount], col: '#1D4ED8' },
      { label: t('kpiRetire'), unit: 'HC', num: String(activeRetire), cls: 'amber', sub: t('kpiRetireSub'), right: state.sim.retireCutoffMonths + 'm window', sp: [0, 120, 240, 360, 430, activeRetire], col: '#92400E' },
      { label: t('kpiAvoided'), unit: 'SAR', num: k.avoidedRetireWasteM.toFixed(1) + 'M', cls: 'emerald', sub: t('kpiAvoidedSub'), right: 'of ' + k.grossTrainM.toFixed(1) + 'M', sp: [0.8, 1.5, 2.4, 3.3, 4.1, k.avoidedRetireWasteM], col: '#047857' },
      { label: t('kpiConflicts'), unit: 'Clashes', num: String(k.postConflicts), cls: k.postConflicts === 0 ? 'emerald' : 'crimson', sub: t('kpiConflictsSub'), right: k.resolvedConflicts + '/' + k.baseConflicts + ' solved', sp: [97, 72, 45, 20, 4, k.postConflicts], col: k.postConflicts === 0 ? '#047857' : '#B91C1C' },
      { label: t('kpiRoi'), unit: 'SAR', num: k.totalEconomicBenefitM.toFixed(1) + 'M', cls: 'emerald', sub: t('kpiRoiSub'), right: 'ROI ' + k.trainingRoiPct + '%', sp: [3.2, 6.8, 10.4, 13.8, 16.5, k.totalEconomicBenefitM], col: '#047857' }
    ];
    document.getElementById('kpiGrid').innerHTML = cards.map(function (c) {
      return '<article class="kpi-card"><div class="kpi-top"><span class="kpi-label">' + esc(c.label) + '</span><span class="kpi-period">FY 2026</span></div><div class="kpi-val-row"><span class="kpi-unit">' + esc(c.unit) + '</span><span class="kpi-num num ' + c.cls + '">' + esc(c.num) + '</span></div>' + sparkSvg(c.sp, c.col) + '<div class="kpi-sub"><span>' + esc(c.sub) + '</span><strong class="num">' + esc(c.right) + '</strong></div></article>';
    }).join('');
  }

  function renderOverviewTable(model) {
    var rows = model.regions.slice().sort(function (a, b) { return b.hiresForPlatinum - a.hiresForPlatinum; });
    document.getElementById('overviewTable').innerHTML =
      '<table><thead><tr><th>ID</th><th>Region</th><th>Headcount</th><th>Saudi %</th><th>Band</th><th>Hires for Platinum</th><th>36m Exits</th><th>Avoidable Waste</th></tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr class="ov-reg" data-id="' + r.id + '" style="cursor:pointer;"><td class="num"><strong>' + r.id + '</strong></td><td><strong>' + esc(field(r, 'name')) + '</strong></td><td class="num">' + r.headcount + '</td><td><div class="meter-track"><div class="meter-fill" style="width:' + r.saudiPct + '%;"></div></div><strong class="num">' + r.saudiPct + '%</strong></td><td>' + bandBadge(r.nitaqatBand) + '</td><td class="num">+' + r.hiresForPlatinum + '</td><td class="num">' + r.retire36m + '</td><td class="num" style="color:var(--s-accent);font-weight:700;">SAR ' + r.activeAvoidedWasteM.toFixed(2) + 'M</td></tr>';
      }).join('') + '</tbody></table>';
    document.querySelectorAll('.ov-reg').forEach(function (el) {
      el.addEventListener('click', function () {
        var rid = el.getAttribute('data-id');
        if (earthHero && REGION_CITIES[rid]) {
          earthHero.go(REGION_CITIES[rid]);
          earthHero.select(rid);
          document.querySelector('.orbital-hero').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      });
    });

    var csvLines = ['ID,Region,Headcount,SaudiCount,SaudiPct,Band,HiresForPlatinum,Retire36m,ActiveAvoidedWasteM'];
    rows.forEach(function (r) {
      csvLines.push([r.id, '"' + r.name_en + '"', r.headcount, r.saudiCount, r.saudiPct, '"' + r.nitaqatBand + '"', r.hiresForPlatinum, r.retire36m, r.activeAvoidedWasteM.toFixed(2)].join(','));
    });
    document.getElementById('btnExportCsv').setAttribute('href', 'data:text/csv;charset=utf-8,' + encodeURIComponent(csvLines.join('\n')));
  }

  function renderNitaqatTable(model) {
    document.getElementById('nitaqatTable').innerHTML =
      '<table><thead><tr><th>Region</th><th>Headcount</th><th>Saudi HC</th><th>Saudi %</th><th>Nitaqat Band</th><th>Hires for 75% Platinum</th><th>Hires for Target (' + state.sim.saudiTargetPct + '%)</th></tr></thead><tbody>' +
      model.regions.map(function (r) {
        return '<tr><td><strong>' + esc(field(r, 'name')) + '</strong></td><td class="num">' + r.headcount + '</td><td class="num">' + r.saudiCount + '</td><td class="num"><strong>' + r.saudiPct + '%</strong></td><td>' + bandBadge(r.nitaqatBand) + '</td><td class="num">' + r.hiresForPlatinum + '</td><td class="num">' + r.targetSaudiHires + '</td></tr>';
      }).join('') + '</tbody></table>';
  }

  function renderRetirementTables(model) {
    document.getElementById('familiesRetireTable').innerHTML =
      '<table><thead><tr><th>Job Family</th><th>Headcount</th><th>Saudi %</th><th>Retiring <=36m</th><th>Training Budget</th><th>Avoidable Waste</th></tr></thead><tbody>' +
      model.families.map(function (f) {
        return '<tr><td><strong>' + esc(field(f, 'name')) + '</strong></td><td class="num">' + f.headcount + '</td><td class="num">' + f.saudiPct + '%</td><td class="num">' + f.retire36m + '</td><td class="num">SAR ' + f.trainingBudgetM.toFixed(2) + 'M</td><td class="num" style="color:var(--s-warning);font-weight:700;">SAR ' + f.retireWaste36mM.toFixed(2) + 'M</td></tr>';
      }).join('') + '</tbody></table>';
    document.getElementById('regionsRetireTable').innerHTML =
      '<table><thead><tr><th>Region</th><th>Retire <=12m</th><th>Retire <=24m</th><th>Retire <=36m</th><th>Active Window Avoided Waste</th></tr></thead><tbody>' +
      model.regions.map(function (r) {
        return '<tr><td><strong>' + esc(field(r, 'name')) + '</strong></td><td class="num">' + r.retire12m + '</td><td class="num">' + r.retire24m + '</td><td class="num">' + r.retire36m + '</td><td class="num" style="color:var(--s-accent);font-weight:700;">SAR ' + r.activeAvoidedWasteM.toFixed(2) + 'M</td></tr>';
      }).join('') + '</tbody></table>';
  }

  function renderPlacementAndSim(model) {
    var base = Engine.computeWorkforce(data, state.filters, { saudiTargetPct: 70, retireCutoffMonths: 12, conflictSolverOn: false, reallocationLiftPct: 0 });
    var bk = base.kpis, sk = model.kpis;
    document.getElementById('slSaudiVal').textContent = state.sim.saudiTargetPct + '%';
    document.getElementById('slCutoffVal').textContent = state.sim.retireCutoffMonths + ' mo';
    document.getElementById('slLiftVal').textContent = state.sim.reallocationLiftPct + '%';
    document.getElementById('chkSolver').checked = state.sim.conflictSolverOn;
    var rows = [
      { m: 'Leadership Same-Wave Conflicts', b: String(bk.baseConflicts), s: String(sk.postConflicts), d: (sk.postConflicts - bk.baseConflicts) + ' clashes' },
      { m: 'Avoided Retirement Training Waste (SAR M)', b: bk.avoidedRetireWasteM.toFixed(2), s: sk.avoidedRetireWasteM.toFixed(2), d: '+' + (sk.avoidedRetireWasteM - bk.avoidedRetireWasteM).toFixed(2) },
      { m: 'Continuity Value Protected (SAR M)', b: '0.00', s: sk.conflictContinuitySavingsM.toFixed(2), d: '+' + sk.conflictContinuitySavingsM.toFixed(2) },
      { m: 'Upskilling Productivity Lift (SAR M)', b: '0.00', s: sk.productivityGainM.toFixed(2), d: '+' + sk.productivityGainM.toFixed(2) },
      { m: 'Total Economic ROI Impact (SAR M)', b: bk.totalEconomicBenefitM.toFixed(2), s: sk.totalEconomicBenefitM.toFixed(2), d: '+' + (sk.totalEconomicBenefitM - bk.totalEconomicBenefitM).toFixed(2) },
      { m: 'Additional Saudi Hires Needed', b: String(bk.hiresTarget), s: String(sk.hiresTarget), d: (sk.hiresTarget - bk.hiresTarget >= 0 ? '+' : '') + (sk.hiresTarget - bk.hiresTarget) }
    ];
    document.getElementById('simCompareTable').innerHTML =
      '<table><thead><tr><th>Metric</th><th>Unoptimized</th><th>Active Policy</th><th>Delta</th></tr></thead><tbody>' +
      rows.map(function (r) { return '<tr><td>' + esc(r.m) + '</td><td class="num">' + esc(r.b) + '</td><td class="num"><strong>' + esc(r.s) + '</strong></td><td class="num" style="color:var(--s-accent);font-weight:700;">' + esc(r.d) + '</td></tr>'; }).join('') + '</tbody></table>';

    var sample = model.placement.pairs.filter(function (p) { return p.hasBaselineConflict; }).slice(0, 15);
    document.getElementById('conflictPairsTable').innerHTML =
      '<table><thead><tr><th>Unit</th><th>Region</th><th>Baseline Mgr / Dep</th><th>Assigned Mgr / Dep</th><th>Status</th></tr></thead><tbody>' +
      sample.map(function (p) {
        var st = p.hasConflict ? '<span class="badge badge-red">Conflict</span>' : '<span class="badge badge-emerald">Resolved ✓</span>';
        return '<tr><td class="num"><strong>' + p.unitId + '</strong></td><td>' + esc(field(p, 'region')) + '</td><td class="num">W' + p.baselineMgrWave + ' / W' + p.baselineDepWave + ' (Clash)</td><td class="num"><strong>W' + p.assignedMgrWave + ' / W' + p.assignedDepWave + '</strong></td><td>' + st + '</td></tr>';
      }).join('') + '</tbody></table>';
  }

  function renderMethodology() {
    document.getElementById('formulaList').innerHTML = t('methFormulas').map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');
    document.getElementById('authorCardTitle').textContent = t('authorCardTitle');
    document.getElementById('authorSummary').textContent = t('authorSummary');
    document.getElementById('disclaimerBox').textContent = field(data.meta, 'disclaimer');
  }

  function openFlashReport() {
    var model = Engine.computeWorkforce(data, state.filters, state.sim);
    var k = model.kpis;
    var html = '<div class="modal-actions no-print"><strong style="color:var(--s-ink);">' + esc(t('flashTitle')) + '</strong>' +
      '<div style="display:flex;gap:8px;"><button type="button" class="btn btn-primary btn-sm" id="printFlashBtn">' + esc(t('flashPrint')) + '</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="closeFlashBtn">' + esc(t('flashClose')) + '</button></div></div>' +
      '<h2 style="margin:0 0 6px;color:var(--s-ink);font-size:var(--p-fs-lg);">' + esc(t('flashTitle')) + '</h2>' +
      '<p style="margin:0 0 12px;font-size:var(--p-fs-xs);color:var(--s-muted);">Illustrative / Synthetic KSA Dataset · 5,000 Employees · Abdulaziz Auqab Alharbi</p>' +
      '<p style="padding:10px 12px;background:var(--s-surface-alt);border-inline-start:4px solid var(--s-brand);font-weight:600;">' + esc(field(model, 'headline')) + '</p>' +
      '<div class="flash-grid">' +
      '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiWorkforce')) + '</div><div class="kpi-num num sapphire" style="font-size:var(--p-fs-lg);">' + k.saudiPct + '%</div></div>' +
      '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiAvoided')) + '</div><div class="kpi-num num emerald" style="font-size:var(--p-fs-lg);">SAR ' + k.avoidedRetireWasteM.toFixed(1) + 'M</div></div>' +
      '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiConflicts')) + '</div><div class="kpi-num num emerald" style="font-size:var(--p-fs-lg);">' + k.postConflicts + ' / ' + k.baseConflicts + '</div></div>' +
      '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiRoi')) + '</div><div class="kpi-num num emerald" style="font-size:var(--p-fs-lg);">SAR ' + k.totalEconomicBenefitM.toFixed(1) + 'M</div></div></div>';
    document.getElementById('flashModalContent').innerHTML = html;
    document.getElementById('flashModal').classList.add('open');
    document.getElementById('closeFlashBtn').addEventListener('click', function () { document.getElementById('flashModal').classList.remove('open'); });
    document.getElementById('printFlashBtn').addEventListener('click', function () { window.print(); });
  }

  function renderAll() {
    var model = Engine.computeWorkforce(data, state.filters, state.sim);
    document.getElementById('answerText').textContent = field(model, 'headline');
    renderKpis(model);
    if (Charts.renderWorkforceSankey) {
      Charts.renderWorkforceSankey(document.getElementById('workforceSankeyChart'), model, data.regions, state.lang, state.filters.band, function (band) {
        state.filters.band = state.filters.band === band ? 'ALL' : band;
        document.getElementById('filterBand').value = state.filters.band;
        renderAll();
      });
    }
    Charts.renderWaterfall(document.getElementById('waterfallChart'), model, state.lang);
    Charts.renderWaveLoads(document.getElementById('waveLoadsChart'), model, state.lang);
    Charts.renderNitaqatGauge(document.getElementById('nitaqatGaugeChart'), model);
    Charts.renderRetireCliff(document.getElementById('retireCliffChart'), model);
    Charts.renderFamilyMatrix(document.getElementById('familyMatrixChart'), model, state.lang);
    Charts.renderNitaqatBars(document.getElementById('nitaqatChart'), model, state.lang);
    renderOverviewTable(model);
    renderNitaqatTable(model);
    renderRetirementTables(model);
    renderPlacementAndSim(model);
    renderMethodology();
    if (earthHero) earthHero.setEvents(buildGlobeEvents(model));
    document.querySelectorAll('.cutoff-btn').forEach(function (b) { b.classList.toggle('active-pill', Number(b.getAttribute('data-cutoff')) === state.sim.retireCutoffMonths); });
    if (root.WorkforceMotion) root.WorkforceMotion.animateChartBars(document.getElementById('tab-overview'));
    if (root.gsap && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      document.querySelectorAll('#kpiGrid .kpi-num').forEach(function (el) {
        var txt = el.textContent || '', m = txt.match(/([\d.]+)/);
        if (!m) return;
        var tgt = parseFloat(m[1]), obj = { v: 0 };
        root.gsap.to(obj, { v: tgt, duration: 0.5, ease: 'power2.out', onUpdate: function () { el.textContent = txt.replace(m[1], obj.v.toFixed(txt.indexOf('.') >= 0 ? 1 : 0)); } });
      });
    }
  }

  function renderPresentSlide(idx) {
    var model = Engine.computeWorkforce(data, state.filters, state.sim), k = model.kpis;
    var stage = document.getElementById('presentStage');
    var activeRet = state.sim.retireCutoffMonths === 12 ? k.retire12m : (state.sim.retireCutoffMonths === 24 ? k.retire24m : k.retire36m);
    var slides = [
      {
        topic: '01 · Answer-First HR Ops Brief',
        title: k.baseConflicts + '→' + k.postConflicts + ' Clashes & SAR ' + k.totalEconomicBenefitM.toFixed(1) + 'M Training ROI Impact',
        sub: field(model, 'headline'),
        render: function (el) {
          el.innerHTML = '<div class="flash-grid" style="margin:8px 0 16px;">' +
            '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiWorkforce')) + '</div><div class="kpi-num num sapphire">' + k.saudiPct + '%</div></div>' +
            '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiRetire')) + '</div><div class="kpi-num num amber">' + activeRet + '</div></div>' +
            '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiAvoided')) + '</div><div class="kpi-num num emerald">SAR ' + k.avoidedRetireWasteM.toFixed(1) + 'M</div></div>' +
            '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiRoi')) + '</div><div class="kpi-num num emerald">SAR ' + k.totalEconomicBenefitM.toFixed(1) + 'M</div></div></div>' +
            '<div id="presChart0" class="chart-box"></div>';
          Charts.renderWaterfall(document.getElementById('presChart0'), model, state.lang);
        }
      },
      {
        topic: '02 · End-to-End Budget & Nitaqat Sankey',
        title: 'Training Budget Flow Across Nitaqat Bands',
        sub: 'Separating active upskilling spend from gated pre-retirement cohorts into knowledge handover.',
        render: function (el) { el.innerHTML = '<div id="presChart1" class="chart-box"></div>'; Charts.renderWorkforceSankey(document.getElementById('presChart1'), model, data.regions, state.lang, state.filters.band, null); }
      },
      {
        topic: '03 · Conflict-Free Wave Distribution',
        title: 'Staggered Manager/Deputy Training Across 250 Units',
        sub: 'Balancing ~125 seats per wave while guaranteeing 0 dual leadership absences.',
        render: function (el) { el.innerHTML = '<div id="presChart2" class="chart-box"></div>'; Charts.renderWaveLoads(document.getElementById('presChart2'), model, state.lang); }
      },
      {
        topic: '04 · Nitaqat Saudization Speedometer',
        title: 'Portfolio Saudization Benchmark (' + k.saudiPct + '% · ' + k.overallBand + ')',
        sub: 'Progress toward 75%+ Platinum parity across 5,000 synthetic staff.',
        render: function (el) { el.innerHTML = '<div id="presChart3" class="chart-box"></div>'; Charts.renderNitaqatGauge(document.getElementById('presChart3'), model); }
      },
      {
        topic: '05 · 36-Month Retirement Cliff',
        title: 'Pre-Retirement Exposure & Avoidable Certification Spend',
        sub: 'Cumulative exit horizon across 12m, 24m, and 36m cutoff windows.',
        render: function (el) { el.innerHTML = '<div id="presChart4" class="chart-box"></div>'; Charts.renderRetireCliff(document.getElementById('presChart4'), model); }
      },
      {
        topic: '06 · 10-Region Nitaqat Compliance',
        title: 'Targeted Hiring Priority Across 10 KSA Regions',
        sub: 'Directing Saudi localization intake to unlock Platinum band parity.',
        render: function (el) { el.innerHTML = '<div id="presChart5" class="chart-box"></div>'; Charts.renderNitaqatBars(document.getElementById('presChart5'), model, state.lang); }
      }
    ];
    presentIdx = (idx + slides.length) % slides.length;
    var s = slides[presentIdx];
    document.getElementById('presentCounter').textContent = (presentIdx + 1) + ' / ' + slides.length;
    document.getElementById('presentTopic').textContent = s.topic;
    stage.innerHTML = '<h2 class="present-title">' + esc(s.title) + '</h2><p class="present-sub">' + esc(s.sub) + '</p><div id="presentBody"></div>';
    s.render(document.getElementById('presentBody'));
  }

  function openPresentMode() {
    document.getElementById('presentModal').classList.add('open');
    document.getElementById('presentModal').setAttribute('aria-hidden', 'false');
    renderPresentSlide(0);
  }
  function closePresentMode() {
    document.getElementById('presentModal').classList.remove('open');
    document.getElementById('presentModal').setAttribute('aria-hidden', 'true');
  }

  function syncSliders() {
    document.getElementById('slSaudi').value = state.sim.saudiTargetPct;
    document.getElementById('slCutoff').value = state.sim.retireCutoffMonths;
    document.getElementById('slLift').value = state.sim.reallocationLiftPct;
    document.getElementById('chkSolver').checked = state.sim.conflictSolverOn;
  }

  function bindEvents() {
    document.getElementById('btnThemeToggle').addEventListener('click', function () { applyTheme(state.theme === 'dark' ? 'light' : 'dark'); });
    document.getElementById('btnViewHeader').addEventListener('click', function () { state.filters.regionId = 'ALL'; document.getElementById('filterRegion').value = 'ALL'; if (earthHero) { earthHero.select(null); earthHero.go('header'); } renderAll(); });
    document.getElementById('btnViewKsa').addEventListener('click', function () { if (earthHero) { earthHero.select(null); earthHero.go('ksa'); } });
    document.getElementById('btnViewGlobe').addEventListener('click', function () { if (earthHero) { earthHero.select(null); earthHero.go('globe'); } });
    document.getElementById('btnLangToggle').addEventListener('click', function () { state.lang = state.lang === 'en' ? 'ar' : 'en'; applyTranslations(); renderAll(); });
    document.querySelectorAll('.cutoff-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.sim.retireCutoffMonths = Number(btn.getAttribute('data-cutoff'));
        syncSliders(); renderAll();
      });
    });
    document.querySelectorAll('.tab-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.tab = btn.getAttribute('data-tab');
        document.querySelectorAll('.tab-btn').forEach(function (b) { var act = b === btn; b.classList.toggle('active', act); b.setAttribute('aria-selected', act ? 'true' : 'false'); });
        document.querySelectorAll('.tab-panel').forEach(function (p) { var act = p.id === 'tab-' + state.tab; p.classList.toggle('active', act); if (act && root.WorkforceMotion) root.WorkforceMotion.animateTabSwitch(p); });
      });
    });
    document.getElementById('filterRegion').addEventListener('change', function (e) {
      state.filters.regionId = e.target.value;
      if (earthHero && e.target.value !== 'ALL' && REGION_CITIES[e.target.value]) { earthHero.go(REGION_CITIES[e.target.value]); earthHero.select(e.target.value); }
      renderAll();
    });
    document.getElementById('filterBand').addEventListener('change', function (e) { state.filters.band = e.target.value; renderAll(); });
    document.getElementById('filterSearch').addEventListener('input', function (e) { state.filters.search = e.target.value; renderAll(); });
    document.getElementById('btnResetFilters').addEventListener('click', function () {
      state.filters = { regionId: 'ALL', band: 'ALL', search: '' };
      document.getElementById('filterRegion').value = 'ALL'; document.getElementById('filterBand').value = 'ALL'; document.getElementById('filterSearch').value = '';
      if (earthHero) { earthHero.select(null); earthHero.go('ksa'); }
      renderAll();
    });
    document.getElementById('slSaudi').addEventListener('input', function (e) { state.sim.saudiTargetPct = Number(e.target.value); renderAll(); });
    document.getElementById('slCutoff').addEventListener('input', function (e) { state.sim.retireCutoffMonths = Number(e.target.value); renderAll(); });
    document.getElementById('slLift').addEventListener('input', function (e) { state.sim.reallocationLiftPct = Number(e.target.value); renderAll(); });
    document.getElementById('chkSolver').addEventListener('change', function (e) { state.sim.conflictSolverOn = e.target.checked; renderAll(); });
    document.querySelectorAll('.preset-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var p = btn.getAttribute('data-preset');
        if (p === 'base') state.sim = { saudiTargetPct: 70, retireCutoffMonths: 12, conflictSolverOn: false, reallocationLiftPct: 0 };
        else if (p === 'bal') state.sim = { saudiTargetPct: 74, retireCutoffMonths: 36, conflictSolverOn: true, reallocationLiftPct: 22 };
        else state.sim = { saudiTargetPct: 78, retireCutoffMonths: 36, conflictSolverOn: true, reallocationLiftPct: 32 };
        syncSliders(); renderAll();
      });
    });
    document.getElementById('btnFlashReport').addEventListener('click', openFlashReport);
    document.getElementById('btnPresentMode').addEventListener('click', openPresentMode);
    document.getElementById('btnPresPrev').addEventListener('click', function () { renderPresentSlide(presentIdx - 1); });
    document.getElementById('btnPresNext').addEventListener('click', function () { renderPresentSlide(presentIdx + 1); });
    document.getElementById('btnPresClose').addEventListener('click', closePresentMode);
    document.addEventListener('keydown', function (ev) {
      var m = document.getElementById('presentModal');
      if (!m || !m.classList.contains('open')) return;
      if (ev.key === 'Escape') closePresentMode();
      else if (ev.key === 'ArrowRight') renderPresentSlide(presentIdx + 1);
      else if (ev.key === 'ArrowLeft') renderPresentSlide(presentIdx - 1);
    });
    document.getElementById('flashModal').addEventListener('click', function (e) { if (e.target === e.currentTarget) e.currentTarget.classList.remove('open'); });
    document.getElementById('presentModal').addEventListener('click', function (e) { if (e.target === e.currentTarget) closePresentMode(); });
  }

  applyTheme(state.theme);
  applyTranslations();
  syncSliders();
  initGlobe(Engine.computeWorkforce(data, state.filters, state.sim));
  bindEvents();
  renderAll();
  if (root.WorkforceMotion) root.WorkforceMotion.animateEntrance();
}(typeof self !== 'undefined' ? self : this));
