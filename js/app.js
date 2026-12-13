(function (root) {
  'use strict';

  var data = root.WORKFORCE_DATA;
  var Engine = root.WorkforceEngine;
  var I18n = root.WorkforceI18n;
  var Charts = root.WorkforceCharts;

  var state = {
    lang: 'en',
    tab: 'overview',
    filters: { regionId: 'ALL', band: 'ALL', search: '' },
    sim: { saudiTargetPct: 74, retireCutoffMonths: 36, conflictSolverOn: true, reallocationLiftPct: 22 }
  };

  function t(k) { return I18n.t(state.lang, k); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function field(obj, base) { return obj[base + '_' + state.lang] || obj[base + '_en'] || ''; }

  function populateSelects() {
    var rSel = document.getElementById('filterRegion');
    var rp = state.filters.regionId;
    rSel.innerHTML = '<option value="ALL">' + esc(t('allRegions')) + '</option>' +
      data.regions.map(function (r) {
        return '<option value="' + r.id + '">' + esc(r.id + ' · ' + field(r, 'name')) + '</option>';
      }).join('');
    rSel.value = rp;

    var bSel = document.getElementById('filterBand');
    var bp = state.filters.band;
    bSel.innerHTML = '<option value="ALL">' + esc(t('allBands')) + '</option>' +
      ['Platinum', 'High Green', 'Mid Green', 'Low Green'].map(function (b) {
        return '<option value="' + b + '">' + b + '</option>';
      }).join('');
    bSel.value = bp;
  }

  function applyTranslations() {
    document.documentElement.lang = state.lang;
    document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
    document.getElementById('appTitle').textContent = field(data.meta, 'title');
    document.getElementById('appSubtitle').textContent = field(data.meta, 'subtitle');
    document.getElementById('syntheticBadge').textContent = t('syntheticBadge');
    document.getElementById('btnLangToggle').textContent = t('btnLang');
    document.getElementById('footerDisclaimer').textContent = field(data.meta, 'disclaimer');
    document.getElementById('filterSearch').placeholder = state.lang === 'ar' ? 'ابحث مثل الرياض أو Platinum...' : 'Search Riyadh, Jeddah, Platinum...';

    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var k = el.getAttribute('data-i18n');
      var v = t(k);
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
    var cards = [
      { label: t('kpiWorkforce'), val: k.headcount.toLocaleString('en-US'), cls: 'sapphire', sub: t('kpiWorkforceSub'), right: k.saudiPct + '% (' + k.overallBand + ')' },
      { label: t('kpiRetire'), val: String(state.sim.retireCutoffMonths === 12 ? k.retire12m : (state.sim.retireCutoffMonths === 24 ? k.retire24m : k.retire36m)), cls: 'amber', sub: t('kpiRetireSub'), right: state.sim.retireCutoffMonths + 'm window' },
      { label: t('kpiAvoided'), val: 'SAR ' + k.avoidedRetireWasteM.toFixed(1) + 'M', cls: 'emerald', sub: t('kpiAvoidedSub'), right: 'of ' + k.grossTrainM.toFixed(1) + 'M' },
      { label: t('kpiConflicts'), val: k.postConflicts + ' / ' + k.baseConflicts, cls: k.postConflicts === 0 ? 'emerald' : 'crimson', sub: t('kpiConflictsSub'), right: k.postConflicts === 0 ? '100% Solved' : 'Active Clash' },
      { label: t('kpiRoi'), val: 'SAR ' + k.totalEconomicBenefitM.toFixed(1) + 'M', cls: 'emerald', sub: t('kpiRoiSub'), right: 'ROI ' + k.trainingRoiPct + '%' }
    ];
    document.getElementById('kpiGrid').innerHTML = cards.map(function (c) {
      return '<article class="kpi-card"><div class="kpi-label">' + esc(c.label) + '</div><div class="kpi-value num ' + c.cls + '">' + esc(c.val) + '</div><div class="kpi-sub"><span>' + esc(c.sub) + '</span><strong class="num">' + esc(c.right) + '</strong></div></article>';
    }).join('');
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
        return '<tr><td><strong>' + esc(field(f, 'name')) + '</strong></td><td class="num">' + f.headcount + '</td><td class="num">' + f.saudiPct + '%</td><td class="num">' + f.retire36m + '</td><td class="num">SAR ' + f.trainingBudgetM.toFixed(2) + 'M</td><td class="num" style="color:var(--amber);font-weight:700;">SAR ' + f.retireWaste36mM.toFixed(2) + 'M</td></tr>';
      }).join('') + '</tbody></table>';

    document.getElementById('regionsRetireTable').innerHTML =
      '<table><thead><tr><th>Region</th><th>Retire <=12m</th><th>Retire <=24m</th><th>Retire <=36m</th><th>Active Window Avoided Waste</th></tr></thead><tbody>' +
      model.regions.map(function (r) {
        return '<tr><td><strong>' + esc(field(r, 'name')) + '</strong></td><td class="num">' + r.retire12m + '</td><td class="num">' + r.retire24m + '</td><td class="num">' + r.retire36m + '</td><td class="num" style="color:var(--emerald);font-weight:700;">SAR ' + r.activeAvoidedWasteM.toFixed(2) + 'M</td></tr>';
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
      rows.map(function (r) {
        return '<tr><td>' + esc(r.m) + '</td><td class="num">' + esc(r.b) + '</td><td class="num"><strong>' + esc(r.s) + '</strong></td><td class="num" style="color:var(--emerald);font-weight:700;">' + esc(r.d) + '</td></tr>';
      }).join('') + '</tbody></table>';

    // Show sample 15 conflicting baseline pairs before vs after solver
    var sample = model.placement.pairs.filter(function (p) { return p.hasBaselineConflict; }).slice(0, 15);
    document.getElementById('conflictPairsTable').innerHTML =
      '<table><thead><tr><th>Unit</th><th>Region</th><th>Baseline Mgr / Dep</th><th>Assigned Mgr / Dep</th><th>Status</th></tr></thead><tbody>' +
      sample.map(function (p) {
        var st = p.hasConflict ? '<span class="badge badge-red">Conflict</span>' : '<span class="badge badge-emerald">Resolved ✓</span>';
        return '<tr><td class="num"><strong>' + p.unitId + '</strong></td><td>' + esc(field(p, 'region')) + '</td><td class="num">W' + p.baselineMgrWave + ' / W' + p.baselineDepWave + ' (Clash)</td><td class="num"><strong>W' + p.assignedMgrWave + ' / W' + p.assignedDepWave + '</strong></td><td>' + st + '</td></tr>';
      }).join('') + '</tbody></table>';
  }

  function renderMethodology() {
    document.getElementById('formulaList').innerHTML = t('methFormulas').map(function (x) {
      return '<li>' + esc(x) + '</li>';
    }).join('');
    document.getElementById('authorCardTitle').textContent = t('authorCardTitle');
    document.getElementById('authorSummary').textContent = t('authorSummary');
    document.getElementById('disclaimerBox').textContent = field(data.meta, 'disclaimer');
  }

  function openFlashReport() {
    var model = Engine.computeWorkforce(data, state.filters, state.sim);
    var k = model.kpis;
    var html = '<div class="modal-actions no-print"><strong style="color:var(--royal);">' + esc(t('flashTitle')) + '</strong>' +
      '<div style="display:flex;gap:8px;"><button type="button" class="btn btn-primary btn-sm" id="printFlashBtn">' + esc(t('flashPrint')) + '</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="closeFlashBtn">' + esc(t('flashClose')) + '</button></div></div>' +
      '<h2 style="margin:0 0 6px;color:var(--royal);">' + esc(t('flashTitle')) + '</h2>' +
      '<p style="margin:0 0 12px;font-size:12px;color:var(--muted);">Illustrative / Synthetic KSA Dataset · 5,000 Employees · Abdulaziz Auqab Alharbi</p>' +
      '<p style="padding:10px 12px;background:var(--surface-alt);border-inline-start:4px solid var(--sapphire);font-weight:600;">' + esc(field(model, 'headline')) + '</p>' +
      '<div class="flash-grid">' +
      '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiWorkforce')) + '</div><div class="kpi-value num sapphire" style="font-size:19px;">' + k.saudiPct + '%</div></div>' +
      '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiAvoided')) + '</div><div class="kpi-value num emerald" style="font-size:19px;">SAR ' + k.avoidedRetireWasteM.toFixed(1) + 'M</div></div>' +
      '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiConflicts')) + '</div><div class="kpi-value num emerald" style="font-size:19px;">' + k.postConflicts + ' / ' + k.baseConflicts + '</div></div>' +
      '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiRoi')) + '</div><div class="kpi-value num emerald" style="font-size:19px;">SAR ' + k.totalEconomicBenefitM.toFixed(1) + 'M</div></div></div>';

    document.getElementById('flashModalContent').innerHTML = html;
    document.getElementById('flashModal').classList.add('open');
    document.getElementById('closeFlashBtn').addEventListener('click', function () { document.getElementById('flashModal').classList.remove('open'); });
    document.getElementById('printFlashBtn').addEventListener('click', function () { window.print(); });
  }

  function renderAll() {
    var model = Engine.computeWorkforce(data, state.filters, state.sim);
    document.getElementById('answerText').textContent = field(model, 'headline');
    renderKpis(model);
    Charts.renderWaterfall(document.getElementById('waterfallChart'), model, state.lang);
    Charts.renderWaveLoads(document.getElementById('waveLoadsChart'), model, state.lang);
    Charts.renderNitaqatBars(document.getElementById('nitaqatChart'), model, state.lang);
    renderNitaqatTable(model);
    renderRetirementTables(model);
    renderPlacementAndSim(model);
    renderMethodology();
    if (root.WorkforceMotion) root.WorkforceMotion.animateChartBars(document.getElementById('tab-overview'));
  }

  function syncSliders() {
    document.getElementById('slSaudi').value = state.sim.saudiTargetPct;
    document.getElementById('slCutoff').value = state.sim.retireCutoffMonths;
    document.getElementById('slLift').value = state.sim.reallocationLiftPct;
    document.getElementById('chkSolver').checked = state.sim.conflictSolverOn;
  }

  function bindEvents() {
    document.getElementById('btnLangToggle').addEventListener('click', function () {
      state.lang = state.lang === 'en' ? 'ar' : 'en';
      applyTranslations();
      renderAll();
    });
    document.querySelectorAll('.tab-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.tab = btn.getAttribute('data-tab');
        document.querySelectorAll('.tab-btn').forEach(function (b) { b.classList.toggle('active', b === btn); });
        document.querySelectorAll('.tab-panel').forEach(function (p) {
          var act = p.id === 'tab-' + state.tab;
          p.classList.toggle('active', act);
          if (act && root.WorkforceMotion) root.WorkforceMotion.animateTabSwitch(p);
        });
      });
    });
    document.getElementById('filterRegion').addEventListener('change', function (e) { state.filters.regionId = e.target.value; renderAll(); });
    document.getElementById('filterBand').addEventListener('change', function (e) { state.filters.band = e.target.value; renderAll(); });
    document.getElementById('filterSearch').addEventListener('input', function (e) { state.filters.search = e.target.value; renderAll(); });
    document.getElementById('btnResetFilters').addEventListener('click', function () {
      state.filters = { regionId: 'ALL', band: 'ALL', search: '' };
      document.getElementById('filterRegion').value = 'ALL';
      document.getElementById('filterBand').value = 'ALL';
      document.getElementById('filterSearch').value = '';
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
        syncSliders();
        renderAll();
      });
    });

    document.getElementById('btnFlashReport').addEventListener('click', openFlashReport);
    document.getElementById('flashModal').addEventListener('click', function (e) {
      if (e.target === e.currentTarget) e.currentTarget.classList.remove('open');
    });
  }

  applyTranslations();
  syncSliders();
  bindEvents();
  renderAll();
  if (root.WorkforceMotion) root.WorkforceMotion.animateEntrance();
}(typeof self !== 'undefined' ? self : this));
