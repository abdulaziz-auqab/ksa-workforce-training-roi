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
  var activeKpiTweens = [], lastEventsSig = '';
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

  function bandLabel(b) {
    if (b === 'Platinum') return t('bandPlatinum');
    if (b === 'High Green') return t('bandHighGreen');
    if (b === 'Mid Green') return t('bandMidGreen');
    if (b === 'Low Green') return t('bandLowGreen');
    return b;
  }

  function applyTheme(th) {
    state.theme = th;
    document.documentElement.setAttribute('data-theme', th);
    try { localStorage.setItem('wf_theme', th); } catch (e) {}
    var btn = document.getElementById('btnThemeToggle');
    if (btn) btn.textContent = th === 'dark' ? t('themeLight') : t('themeDark');
  }

  function buildGlobeEvents(model) {
    var isAr = state.lang === 'ar';
    return (model.regions || []).map(function (r) {
      return {
        id: r.id,
        city: REGION_CITIES[r.id] || 'الرياض',
        title: (isAr ? r.name_ar : r.name_en) + ' · ' + r.saudiPct + '%',
        sub: isAr
          ? (r.headcount + ' موظف · ' + bandLabel(r.nitaqatBand) + ' · ' + r.retire36m + ' متقاعد')
          : (r.headcount + ' staff · ' + r.nitaqatBand + ' · ' + r.retire36m + ' exits')
      };
    });
  }

  function eventsSignature(evs) {
    return evs.map(function (e) { return e.id + ':' + e.title + ':' + e.sub; }).join('|');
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

  function flyKsaBalanced(dur) {
    if (!earthHero) return;
    earthHero.fly(function (w, h) {
      return { lat: 24.0, lon: 44.6, r: Math.max(w, h) * 0.54, cx: w * 0.50, cy: h * 0.45 };
    }, dur || 0);
  }

  function initGlobe(model) {
    var host = document.getElementById('earthGlobe');
    if (!host || !root.EarthHero) return;
    var evs = buildGlobeEvents(model);
    lastEventsSig = eventsSignature(evs);
    earthHero = root.EarthHero.create(host, {
      assets: 'assets/earth/',
      view: 'ksa', mode: 'day', border: true, cities: 'major',
      labels: true, drag: true, wheel: false, intro: 'subtle', pulse: true,
      poster: 'assets/hero-workforce-riyadh.jpg',
      events: evs,
      onProject: drawAcademyArcs,
      onEvent: function (ev) {
        if (!ev) return;
        state.filters.regionId = state.filters.regionId === ev.id ? 'ALL' : ev.id;
        document.getElementById('filterRegion').value = state.filters.regionId;
        if (earthHero) {
          if (state.filters.regionId === 'ALL') {
            earthHero.select(null);
            flyKsaBalanced(600);
          } else {
            earthHero.go(ev.city);
            earthHero.select(ev.id);
          }
        }
        renderAll();
      }
    });
    if (!earthHero || !earthHero.ok) { earthHero = null; return; }
    flyKsaBalanced(0);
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
      ['Platinum', 'High Green', 'Mid Green', 'Low Green'].map(function (b) { return '<option value="' + b + '">' + esc(bandLabel(b)) + '</option>'; }).join('');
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
    return '<span class="badge ' + cls + '">' + esc(bandLabel(b)) + '</span>';
  }

  function killKpiTweens() {
    while (activeKpiTweens.length) {
      var tw = activeKpiTweens.pop();
      if (tw && tw.kill) tw.kill();
    }
  }

  function renderKpis(model, animate) {
    killKpiTweens();
    var k = model.kpis, isAr = state.lang === 'ar', fyPeriod = t('kpiPeriodFy');
    var activeRetire = state.sim.retireCutoffMonths === 12 ? k.retire12m : (state.sim.retireCutoffMonths === 24 ? k.retire24m : k.retire36m);
    var cards = [
      { label: t('kpiWorkforce'), unit: t('unitHc'), num: String(k.headcount), cls: 'sapphire', sub: t('kpiWorkforceSub'), right: k.saudiPct + '% (' + bandLabel(k.overallBand) + ')', sp: [4400, 4600, 4750, 4880, 4940, k.headcount], col: '#1D4ED8' },
      { label: t('kpiRetire'), unit: t('unitHc'), num: String(activeRetire), cls: 'amber', sub: t('kpiRetireSub'), right: state.sim.retireCutoffMonths + (isAr ? 'ش نافذة' : 'm window'), sp: [0, 120, 240, 360, 430, activeRetire], col: '#92400E' },
      { label: t('kpiAvoided'), unit: t('unitSar'), num: k.avoidedRetireWasteM.toFixed(1) + 'M', cls: 'emerald', sub: t('kpiAvoidedSub'), right: t('ofWord') + ' ' + k.grossTrainM.toFixed(1) + 'M', sp: [0.8, 1.5, 2.4, 3.3, 4.1, k.avoidedRetireWasteM], col: '#047857' },
      { label: t('kpiConflicts'), unit: t('unitClashes'), num: String(k.postConflicts), cls: k.postConflicts === 0 ? 'emerald' : 'crimson', sub: t('kpiConflictsSub'), right: k.resolvedConflicts + '/' + k.baseConflicts + ' ' + t('solvedWord'), sp: [97, 72, 45, 20, 4, k.postConflicts], col: k.postConflicts === 0 ? '#047857' : '#B91C1C' },
      { label: t('kpiRoi'), unit: t('unitSar'), num: k.totalEconomicBenefitM.toFixed(1) + 'M', cls: 'emerald', sub: t('kpiRoiSub'), right: t('roiPrefix') + ' ' + k.trainingRoiPct + '%', sp: [3.2, 6.8, 10.4, 13.8, 16.5, k.totalEconomicBenefitM], col: '#047857' }
    ];
    document.getElementById('kpiGrid').innerHTML = cards.map(function (c) {
      return '<article class="kpi-card"><div class="kpi-top"><span class="kpi-label">' + esc(c.label) + '</span><span class="kpi-period">' + esc(fyPeriod) + '</span></div><div class="kpi-val-row"><span class="kpi-unit">' + esc(c.unit) + '</span><span class="kpi-num num ' + c.cls + '">' + esc(c.num) + '</span></div>' + sparkSvg(c.sp, c.col) + '<div class="kpi-sub"><span>' + esc(c.sub) + '</span><strong class="num">' + esc(c.right) + '</strong></div></article>';
    }).join('');

    if (animate && root.gsap && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      document.querySelectorAll('#kpiGrid .kpi-num').forEach(function (el) {
        var txt = el.textContent || '', m = txt.match(/([\d.]+)/);
        if (!m) return;
        var tgt = parseFloat(m[1]), obj = { v: tgt * 0.7 };
        activeKpiTweens.push(root.gsap.to(obj, { v: tgt, duration: 0.45, ease: 'power2.out', onUpdate: function () { el.textContent = txt.replace(m[1], obj.v.toFixed(txt.indexOf('.') >= 0 ? 1 : 0)); } }));
      });
    }
  }

  function renderOverviewTable(model) {
    var rows = model.regions.slice().sort(function (a, b) { return b.hiresForPlatinum - a.hiresForPlatinum; });
    var sarUnit = t('unitSar');
    var body = rows.length
      ? rows.map(function (r) {
          return '<tr class="ov-reg" data-id="' + r.id + '" style="cursor:pointer;"><td class="num"><strong>' + r.id + '</strong></td><td><strong>' + esc(field(r, 'name')) + '</strong></td><td class="num">' + r.headcount + '</td><td><div class="meter-track"><div class="meter-fill" style="width:' + r.saudiPct + '%;"></div></div><strong class="num">' + r.saudiPct + '%</strong></td><td>' + bandBadge(r.nitaqatBand) + '</td><td class="num">+' + r.hiresForPlatinum + '</td><td class="num">' + r.retire36m + '</td><td class="num" style="color:var(--s-accent);font-weight:700;">' + esc(sarUnit) + ' ' + r.activeAvoidedWasteM.toFixed(2) + 'M</td></tr>';
        }).join('')
      : '<tr><td colspan="8" class="empty-state-cell">' + esc(t('emptyState')) + '</td></tr>';
    document.getElementById('overviewTable').innerHTML =
      '<table><thead><tr><th>' + esc(t('colId')) + '</th><th>' + esc(t('colRegion')) + '</th><th>' + esc(t('colHeadcount')) + '</th><th>' + esc(t('colSaudiPct')) + '</th><th>' + esc(t('colBand')) + '</th><th>' + esc(t('colHiresPlat')) + '</th><th>' + esc(t('colExits36m')) + '</th><th>' + esc(t('colAvoidWaste')) + '</th></tr></thead><tbody>' +
      body + '</tbody></table>';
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
    var body = model.regions.length
      ? model.regions.map(function (r) {
          return '<tr><td><strong>' + esc(field(r, 'name')) + '</strong></td><td class="num">' + r.headcount + '</td><td class="num">' + r.saudiCount + '</td><td class="num"><strong>' + r.saudiPct + '%</strong></td><td>' + bandBadge(r.nitaqatBand) + '</td><td class="num">' + r.hiresForPlatinum + '</td><td class="num">' + r.targetSaudiHires + '</td></tr>';
        }).join('')
      : '<tr><td colspan="7" class="empty-state-cell">' + esc(t('emptyState')) + '</td></tr>';
    document.getElementById('nitaqatTable').innerHTML =
      '<table><thead><tr><th>' + esc(t('colRegion')) + '</th><th>' + esc(t('colHeadcount')) + '</th><th>' + esc(t('colSaudiHc')) + '</th><th>' + esc(t('colSaudiPct')) + '</th><th>' + esc(t('colNitaqatBand')) + '</th><th>' + esc(t('colHires75')) + '</th><th>' + esc(t('colHiresTarget')) + ' (' + state.sim.saudiTargetPct + '%)</th></tr></thead><tbody>' +
      body + '</tbody></table>';
  }

  function renderRetirementTables(model) {
    var sarUnit = t('unitSar');
    document.getElementById('familiesRetireTable').innerHTML =
      '<table><thead><tr><th>' + esc(t('colJobFamily')) + '</th><th>' + esc(t('colHeadcount')) + '</th><th>' + esc(t('colSaudiPct')) + '</th><th>' + esc(t('colRetire36')) + '</th><th>' + esc(t('colTrainBudget')) + '</th><th>' + esc(t('colAvoidWaste')) + '</th></tr></thead><tbody>' +
      model.families.map(function (f) {
        return '<tr><td><strong>' + esc(field(f, 'name')) + '</strong></td><td class="num">' + f.headcount + '</td><td class="num">' + f.saudiPct + '%</td><td class="num">' + f.retire36m + '</td><td class="num">' + esc(sarUnit) + ' ' + f.trainingBudgetM.toFixed(2) + 'M</td><td class="num" style="color:var(--s-warning);font-weight:700;">' + esc(sarUnit) + ' ' + f.retireWaste36mM.toFixed(2) + 'M</td></tr>';
      }).join('') + '</tbody></table>';

    var regBody = model.regions.length
      ? model.regions.map(function (r) {
          return '<tr><td><strong>' + esc(field(r, 'name')) + '</strong></td><td class="num">' + r.retire12m + '</td><td class="num">' + r.retire24m + '</td><td class="num">' + r.retire36m + '</td><td class="num" style="color:var(--s-accent);font-weight:700;">' + esc(sarUnit) + ' ' + r.activeAvoidedWasteM.toFixed(2) + 'M</td></tr>';
        }).join('')
      : '<tr><td colspan="5" class="empty-state-cell">' + esc(t('emptyState')) + '</td></tr>';
    document.getElementById('regionsRetireTable').innerHTML =
      '<table><thead><tr><th>' + esc(t('colRegion')) + '</th><th>' + esc(t('colRetire12')) + '</th><th>' + esc(t('colRetire24')) + '</th><th>' + esc(t('colRetire36')) + '</th><th>' + esc(t('colActiveWaste')) + '</th></tr></thead><tbody>' +
      regBody + '</tbody></table>';
  }

  function renderPlacementAndSim(model) {
    var base = Engine.computeWorkforce(data, state.filters, { saudiTargetPct: 70, retireCutoffMonths: 12, conflictSolverOn: false, reallocationLiftPct: 0 });
    var bk = base.kpis, sk = model.kpis;
    document.getElementById('slSaudiVal').textContent = state.sim.saudiTargetPct + '%';
    document.getElementById('slCutoffVal').textContent = state.sim.retireCutoffMonths + ' ' + t('moShort');
    document.getElementById('slLiftVal').textContent = state.sim.reallocationLiftPct + '%';
    document.getElementById('chkSolver').checked = state.sim.conflictSolverOn;
    var rows = [
      { m: t('simMetricClash'), b: String(bk.baseConflicts), s: String(sk.postConflicts), d: (sk.postConflicts - bk.baseConflicts) + ' ' + t('clashesUnit') },
      { m: t('simMetricAvoided'), b: bk.avoidedRetireWasteM.toFixed(2), s: sk.avoidedRetireWasteM.toFixed(2), d: '+' + (sk.avoidedRetireWasteM - bk.avoidedRetireWasteM).toFixed(2) },
      { m: t('simMetricCont'), b: '0.00', s: sk.conflictContinuitySavingsM.toFixed(2), d: '+' + sk.conflictContinuitySavingsM.toFixed(2) },
      { m: t('simMetricLift'), b: '0.00', s: sk.productivityGainM.toFixed(2), d: '+' + sk.productivityGainM.toFixed(2) },
      { m: t('simMetricRoi'), b: bk.totalEconomicBenefitM.toFixed(2), s: sk.totalEconomicBenefitM.toFixed(2), d: '+' + (sk.totalEconomicBenefitM - bk.totalEconomicBenefitM).toFixed(2) },
      { m: t('simMetricHires'), b: String(bk.hiresTarget), s: String(sk.hiresTarget), d: (sk.hiresTarget - bk.hiresTarget >= 0 ? '+' : '') + (sk.hiresTarget - bk.hiresTarget) }
    ];
    document.getElementById('simCompareTable').innerHTML =
      '<table><thead><tr><th>' + esc(t('colMetric')) + '</th><th>' + esc(t('colUnoptimized')) + '</th><th>' + esc(t('colActivePolicy')) + '</th><th>' + esc(t('colDelta')) + '</th></tr></thead><tbody>' +
      rows.map(function (r) { return '<tr><td>' + esc(r.m) + '</td><td class="num">' + esc(r.b) + '</td><td class="num"><strong>' + esc(r.s) + '</strong></td><td class="num" style="color:var(--s-accent);font-weight:700;">' + esc(r.d) + '</td></tr>'; }).join('') + '</tbody></table>';

    var sample = model.placement.pairs.filter(function (p) { return p.hasBaselineConflict; }).slice(0, 15);
    var isAr = state.lang === 'ar', wPref = isAr ? 'م' : 'W';
    var pairBody = sample.length
      ? sample.map(function (p) {
          var st = p.hasConflict ? '<span class="badge badge-red">' + esc(t('statusConflict')) + '</span>' : '<span class="badge badge-emerald">' + esc(t('statusResolved')) + '</span>';
          return '<tr><td class="num"><strong>' + p.unitId + '</strong></td><td>' + esc(field(p, 'region')) + '</td><td class="num">' + wPref + p.baselineMgrWave + ' / ' + wPref + p.baselineDepWave + ' (' + esc(t('clashWord')) + ')</td><td class="num"><strong>' + wPref + p.assignedMgrWave + ' / ' + wPref + p.assignedDepWave + '</strong></td><td>' + st + '</td></tr>';
        }).join('')
      : '<tr><td colspan="5" class="empty-state-cell">' + esc(t('emptyPairsState')) + '</td></tr>';
    document.getElementById('conflictPairsTable').innerHTML =
      '<table><thead><tr><th>' + esc(t('colUnit')) + '</th><th>' + esc(t('colRegion')) + '</th><th>' + esc(t('colBasePair')) + '</th><th>' + esc(t('colAssignedPair')) + '</th><th>' + esc(t('colStatus')) + '</th></tr></thead><tbody>' +
      pairBody + '</tbody></table>';
  }

  function renderMethodology() {
    document.getElementById('formulaList').innerHTML = t('methFormulas').map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');
    document.getElementById('authorCardTitle').textContent = t('authorCardTitle');
    document.getElementById('authorSummary').textContent = t('authorSummary');
    document.getElementById('disclaimerBox').textContent = field(data.meta, 'disclaimer');
  }

  function closeFlashReport() {
    var fm = document.getElementById('flashModal');
    fm.classList.remove('open');
    fm.setAttribute('aria-hidden', 'true');
    document.getElementById('flashModalContent').innerHTML = '';
  }

  function openFlashReport() {
    var model = Engine.computeWorkforce(data, state.filters, state.sim);
    var k = model.kpis, sarUnit = t('unitSar');
    var html = '<div class="modal-actions no-print"><strong style="color:var(--s-ink);">' + esc(t('flashTitle')) + '</strong>' +
      '<div style="display:flex;gap:8px;"><button type="button" class="btn btn-primary btn-sm" id="printFlashBtn">' + esc(t('flashPrint')) + '</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="closeFlashBtn">' + esc(t('flashClose')) + '</button></div></div>' +
      '<h2 style="margin:0 0 6px;color:var(--s-ink);font-size:var(--p-fs-lg);">' + esc(t('flashTitle')) + '</h2>' +
      '<p style="margin:0 0 12px;font-size:var(--p-fs-xs);color:var(--s-muted);">' + esc(t('flashSub')) + '</p>' +
      '<p style="padding:10px 12px;background:var(--s-surface-alt);border-inline-start:4px solid var(--s-brand);font-weight:600;">' + esc(field(model, 'headline')) + '</p>' +
      '<div class="flash-grid">' +
      '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiWorkforce')) + '</div><div class="kpi-num num sapphire" style="font-size:var(--p-fs-lg);">' + k.saudiPct + '%</div></div>' +
      '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiAvoided')) + '</div><div class="kpi-num num emerald" style="font-size:var(--p-fs-lg);">' + esc(sarUnit) + ' ' + k.avoidedRetireWasteM.toFixed(1) + 'M</div></div>' +
      '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiConflicts')) + '</div><div class="kpi-num num emerald" style="font-size:var(--p-fs-lg);">' + k.postConflicts + ' / ' + k.baseConflicts + '</div></div>' +
      '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiRoi')) + '</div><div class="kpi-num num emerald" style="font-size:var(--p-fs-lg);">' + esc(sarUnit) + ' ' + k.totalEconomicBenefitM.toFixed(1) + 'M</div></div></div>';
    document.getElementById('flashModalContent').innerHTML = html;
    var fm = document.getElementById('flashModal');
    fm.classList.add('open');
    fm.setAttribute('aria-hidden', 'false');
    document.getElementById('closeFlashBtn').addEventListener('click', closeFlashReport);
    document.getElementById('printFlashBtn').addEventListener('click', function () { window.print(); });
  }

  function renderAll(opts) {
    var model = Engine.computeWorkforce(data, state.filters, state.sim);
    document.getElementById('answerText').textContent = field(model, 'headline');
    renderKpis(model, Boolean(opts && opts.animateKpis));
    if (Charts.renderWorkforceSankey) {
      Charts.renderWorkforceSankey(document.getElementById('workforceSankeyChart'), model, data.regions, state.lang, state.filters.band, function (band) {
        state.filters.band = state.filters.band === band ? 'ALL' : band;
        document.getElementById('filterBand').value = state.filters.band;
        renderAll();
      });
    }
    Charts.renderWaterfall(document.getElementById('waterfallChart'), model, state.lang);
    Charts.renderWaveLoads(document.getElementById('waveLoadsChart'), model, state.lang);
    Charts.renderNitaqatGauge(document.getElementById('nitaqatGaugeChart'), model, state.lang);
    Charts.renderRetireCliff(document.getElementById('retireCliffChart'), model, state.lang);
    Charts.renderFamilyMatrix(document.getElementById('familyMatrixChart'), model, state.lang);
    Charts.renderNitaqatBars(document.getElementById('nitaqatChart'), model, state.lang);
    renderOverviewTable(model);
    renderNitaqatTable(model);
    renderRetirementTables(model);
    renderPlacementAndSim(model);
    renderMethodology();
    if (earthHero) {
      var evs = buildGlobeEvents(model), sig = eventsSignature(evs);
      if (sig !== lastEventsSig) {
        lastEventsSig = sig;
        earthHero.setEvents(evs);
      }
    }
    document.querySelectorAll('.cutoff-btn').forEach(function (b) { b.classList.toggle('active-pill', Number(b.getAttribute('data-cutoff')) === state.sim.retireCutoffMonths); });
    var pm = document.getElementById('presentModal');
    if (pm && pm.classList.contains('open')) renderPresentSlide(presentIdx);
    if (root.WorkforceMotion) root.WorkforceMotion.animateChartBars(document.getElementById('tab-overview'));
  }

  function renderPresentSlide(idx) {
    var model = Engine.computeWorkforce(data, state.filters, state.sim), k = model.kpis;
    var isAr = state.lang === 'ar', sarUnit = t('unitSar');
    var stage = document.getElementById('presentStage');
    var activeRet = state.sim.retireCutoffMonths === 12 ? k.retire12m : (state.sim.retireCutoffMonths === 24 ? k.retire24m : k.retire36m);
    var slides = [
      {
        topic: t('presSlide1Topic'),
        title: isAr
          ? ('تعارضات ' + k.baseConflicts + '←' + k.postConflicts + ' وأثر اقتصادي ' + k.totalEconomicBenefitM.toFixed(1) + ' م.ر')
          : (k.baseConflicts + '→' + k.postConflicts + ' Clashes & SAR ' + k.totalEconomicBenefitM.toFixed(1) + 'M Training ROI Impact'),
        sub: field(model, 'headline'),
        render: function (el) {
          el.innerHTML = '<div class="flash-grid" style="margin:8px 0 16px;">' +
            '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiWorkforce')) + '</div><div class="kpi-num num sapphire">' + k.saudiPct + '%</div></div>' +
            '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiRetire')) + '</div><div class="kpi-num num amber">' + activeRet + '</div></div>' +
            '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiAvoided')) + '</div><div class="kpi-num num emerald">' + esc(sarUnit) + ' ' + k.avoidedRetireWasteM.toFixed(1) + 'M</div></div>' +
            '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiRoi')) + '</div><div class="kpi-num num emerald">' + esc(sarUnit) + ' ' + k.totalEconomicBenefitM.toFixed(1) + 'M</div></div></div>' +
            '<div id="presChart0" class="chart-box"></div>';
          Charts.renderWaterfall(document.getElementById('presChart0'), model, state.lang);
        }
      },
      {
        topic: t('presSlide2Topic'),
        title: t('presSlide2Title'),
        sub: t('presSlide2Sub'),
        render: function (el) { el.innerHTML = '<div id="presChart1" class="chart-box"></div>'; Charts.renderWorkforceSankey(document.getElementById('presChart1'), model, data.regions, state.lang, state.filters.band, null); }
      },
      {
        topic: t('presSlide3Topic'),
        title: t('presSlide3Title'),
        sub: t('presSlide3Sub'),
        render: function (el) { el.innerHTML = '<div id="presChart2" class="chart-box"></div>'; Charts.renderWaveLoads(document.getElementById('presChart2'), model, state.lang); }
      },
      {
        topic: t('presSlide4Topic'),
        title: isAr
          ? ('مؤشر السعودة ونطاقات (' + k.saudiPct + '% · ' + bandLabel(k.overallBand) + ')')
          : ('Portfolio Saudization Benchmark (' + k.saudiPct + '% · ' + k.overallBand + ')'),
        sub: t('presSlide4Sub'),
        render: function (el) { el.innerHTML = '<div id="presChart3" class="chart-box"></div>'; Charts.renderNitaqatGauge(document.getElementById('presChart3'), model, state.lang); }
      },
      {
        topic: t('presSlide5Topic'),
        title: t('presSlide5Title'),
        sub: t('presSlide5Sub'),
        render: function (el) { el.innerHTML = '<div id="presChart4" class="chart-box"></div>'; Charts.renderRetireCliff(document.getElementById('presChart4'), model, state.lang); }
      },
      {
        topic: t('presSlide6Topic'),
        title: t('presSlide6Title'),
        sub: t('presSlide6Sub'),
        render: function (el) { el.innerHTML = '<div id="presChart5" class="chart-box"></div>'; Charts.renderNitaqatBars(document.getElementById('presChart5'), model, state.lang); }
      }
    ];
    presentIdx = (idx + slides.length) % slides.length;
    var s = slides[presentIdx];
    document.getElementById('presentCounter').textContent = (presentIdx + 1) + ' / ' + slides.length;
    document.getElementById('presentTopic').textContent = s.topic || t('presBarTopic');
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
    document.getElementById('btnViewHeader').addEventListener('click', function () { if (earthHero) { earthHero.select(null); earthHero.go('header'); } });
    document.getElementById('btnViewKsa').addEventListener('click', function () { if (earthHero) { earthHero.select(null); flyKsaBalanced(600); } });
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
      if (earthHero) {
        if (e.target.value === 'ALL') {
          earthHero.select(null);
          flyKsaBalanced(600);
        } else if (REGION_CITIES[e.target.value]) {
          earthHero.go(REGION_CITIES[e.target.value]);
          earthHero.select(e.target.value);
        }
      }
      renderAll();
    });
    document.getElementById('filterBand').addEventListener('change', function (e) { state.filters.band = e.target.value; renderAll(); });
    document.getElementById('filterSearch').addEventListener('input', function (e) { state.filters.search = e.target.value; renderAll(); });
    document.getElementById('btnResetFilters').addEventListener('click', function () {
      state.filters = { regionId: 'ALL', band: 'ALL', search: '' };
      document.getElementById('filterRegion').value = 'ALL'; document.getElementById('filterBand').value = 'ALL'; document.getElementById('filterSearch').value = '';
      if (earthHero) { earthHero.select(null); flyKsaBalanced(600); }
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
      var fm = document.getElementById('flashModal');
      if (ev.key === 'Escape') {
        if (m && m.classList.contains('open')) closePresentMode();
        else if (fm && fm.classList.contains('open')) closeFlashReport();
        return;
      }
      if (m && m.classList.contains('open')) {
        var step = state.lang === 'ar' ? -1 : 1;
        if (ev.key === 'ArrowRight') renderPresentSlide(presentIdx + step);
        else if (ev.key === 'ArrowLeft') renderPresentSlide(presentIdx - step);
      }
    });
    document.getElementById('flashModal').addEventListener('click', function (e) { if (e.target === e.currentTarget) closeFlashReport(); });
    document.getElementById('presentModal').addEventListener('click', function (e) { if (e.target === e.currentTarget) closePresentMode(); });
  }

  applyTheme(state.theme);
  applyTranslations();
  syncSliders();
  initGlobe(Engine.computeWorkforce(data, state.filters, state.sim));
  bindEvents();
  renderAll({ animateKpis: true });
  if (root.WorkforceMotion) root.WorkforceMotion.animateEntrance();
}(typeof self !== 'undefined' ? self : this));
