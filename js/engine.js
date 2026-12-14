(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.WorkforceEngine = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function r1(n) { return Math.round((n + Number.EPSILON) * 10) / 10; }
  function r2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }

  function nitaqatBand(pct) {
    if (pct >= 75.0) return 'Platinum';
    if (pct >= 68.0) return 'High Green';
    if (pct >= 60.0) return 'Mid Green';
    return 'Low Green';
  }

  /**
   * Conflict-Free Training Placement Solver:
   * Assigns every Deputy to the least-loaded wave different from their Manager's wave,
   * guaranteeing 0 simultaneous-absence conflicts across all 250 leadership units.
   */
  function solvePlacements(pairs, enableSolver) {
    var waveCounts = { 1: 0, 2: 0, 3: 0, 4: 0 };
    var baseConflicts = 0;

    pairs.forEach(function (p) {
      if (p.baselineMgrWave === p.baselineDepWave) baseConflicts += 1;
      waveCounts[p.baselineMgrWave] += 1;
    });

    if (!enableSolver) {
      var rawCounts = { 1: 0, 2: 0, 3: 0, 4: 0 };
      var rawSolved = pairs.map(function (p) {
        rawCounts[p.baselineMgrWave] += 1;
        rawCounts[p.baselineDepWave] += 1;
        return Object.assign({}, p, {
          assignedMgrWave: p.baselineMgrWave,
          assignedDepWave: p.baselineDepWave,
          hasConflict: p.baselineMgrWave === p.baselineDepWave
        });
      });
      return {
        pairs: rawSolved,
        baseConflicts: baseConflicts,
        postConflicts: baseConflicts,
        resolvedCount: 0,
        waveLoads: [1, 2, 3, 4].map(function (w) { return { wave: w, seats: rawCounts[w] }; })
      };
    }

    var solved = pairs.map(function (p) {
      var mw = p.baselineMgrWave;
      var dw = p.baselineDepWave;
      if (dw === mw) {
        // Pick least-loaded wave among the 3 non-conflicting waves
        var bestW = null;
        var bestLoad = Infinity;
        [1, 2, 3, 4].forEach(function (cand) {
          if (cand !== mw && waveCounts[cand] < bestLoad) {
            bestLoad = waveCounts[cand];
            bestW = cand;
          }
        });
        dw = bestW;
      }
      waveCounts[dw] += 1;
      return Object.assign({}, p, {
        assignedMgrWave: mw,
        assignedDepWave: dw,
        hasConflict: mw === dw
      });
    });

    var postConflicts = solved.filter(function (p) { return p.hasConflict; }).length;
    return {
      pairs: solved,
      baseConflicts: baseConflicts,
      postConflicts: postConflicts,
      resolvedCount: baseConflicts - postConflicts,
      waveLoads: [1, 2, 3, 4].map(function (w) { return { wave: w, seats: waveCounts[w] }; })
    };
  }

  function computeWorkforce(data, filters, simState) {
    filters = filters || {};
    simState = simState || {};

    var regionFilter = filters.regionId || 'ALL';
    var bandFilter = filters.band || 'ALL';
    var search = (filters.search || '').trim().toLowerCase();

    var saudiTargetPct = Math.max(60, Math.min(82, simState.saudiTargetPct !== undefined ? Number(simState.saudiTargetPct) : 74));
    var retireCutoffMonths = Number(simState.retireCutoffMonths || 36); // 12 | 24 | 36
    var conflictSolverOn = simState.conflictSolverOn !== undefined ? Boolean(simState.conflictSolverOn) : true;
    var reallocationLiftPct = Math.max(0, Math.min(40, simState.reallocationLiftPct !== undefined ? Number(simState.reallocationLiftPct) : 22));

    var filteredRegions = (data.regions || []).filter(function (r) {
      if (regionFilter !== 'ALL' && r.id !== regionFilter) return false;
      if (bandFilter !== 'ALL' && r.nitaqatBand !== bandFilter) return false;
      if (search) {
        var hay = (r.id + ' ' + r.name_en + ' ' + r.name_ar + ' ' + r.nitaqatBand).toLowerCase();
        if (hay.indexOf(search) === -1) return false;
      }
      return true;
    });

    var visibleRegIds = {};
    filteredRegions.forEach(function (r) { visibleRegIds[r.id] = true; });

    var headcount = 0, saudiCount = 0, hiresPlatinum = 0, hiresTarget = 0;
    var ret12 = 0, ret24 = 0, ret36 = 0;
    var grossTrainM = 0, avoidedRetireWasteM = 0;

    var regionsEnriched = filteredRegions.map(function (r) {
      var wasteM = retireCutoffMonths === 12 ? r.retireWaste12mM : (retireCutoffMonths === 24 ? r.retireWaste24mM : r.retireWaste36mM);
      var retActive = retireCutoffMonths === 12 ? r.retire12m : (retireCutoffMonths === 24 ? r.retire24m : r.retire36m);
      var targetSaudiNeeded = Math.max(0, Math.ceil((saudiTargetPct / 100) * r.headcount - r.saudiCount));

      headcount += r.headcount;
      saudiCount += r.saudiCount;
      hiresPlatinum += r.hiresForPlatinum;
      hiresTarget += targetSaudiNeeded;
      ret12 += r.retire12m;
      ret24 += r.retire24m;
      ret36 += r.retire36m;
      grossTrainM += r.trainingBudgetM;
      avoidedRetireWasteM += wasteM;

      return Object.assign({}, r, {
        activeRetireCount: retActive,
        activeAvoidedWasteM: wasteM,
        targetSaudiHires: targetSaudiNeeded
      });
    });

    grossTrainM = r2(grossTrainM);
    avoidedRetireWasteM = r2(avoidedRetireWasteM);
    var saudiPct = headcount > 0 ? r1((saudiCount / headcount) * 100) : 0;
    var overallBand = nitaqatBand(saudiPct);

    // Filter unit pairs by visible regions
    var scopedPairs = (data.unitPairs || []).filter(function (p) { return visibleRegIds[p.regionId]; });
    var placement = solvePlacements(scopedPairs, conflictSolverOn);
    var conflictCostSar = (data.meta && data.meta.conflictCostSar) || 48000;
    var conflictContinuitySavingsM = r2((placement.resolvedCount * conflictCostSar) / 1e6);

    // Effective Reallocated Value = Net Optimized Spend * (1 + Reallocation Productivity Lift %)
    var netOptimizedBudgetM = r2(Math.max(0, grossTrainM - avoidedRetireWasteM));
    var productivityGainM = r2(netOptimizedBudgetM * (reallocationLiftPct / 100));
    var totalEconomicBenefitM = r2(avoidedRetireWasteM + conflictContinuitySavingsM + productivityGainM);
    var trainingRoiPct = netOptimizedBudgetM > 0 ? r1((totalEconomicBenefitM / netOptimizedBudgetM) * 100) : 0;

    var s1 = r2(grossTrainM - avoidedRetireWasteM);
    var waterfall = [
      { key: 'grossBudget', type: 'total', start: 0, end: grossTrainM, value: grossTrainM },
      { key: 'avoidedWaste', type: 'delta', start: s1, end: grossTrainM, value: -avoidedRetireWasteM },
      { key: 'netBudget', type: 'subtotal', start: 0, end: s1, value: s1 },
      { key: 'continuityGain', type: 'plus', start: s1, end: r2(s1 + conflictContinuitySavingsM), value: conflictContinuitySavingsM },
      { key: 'reallocationGain', type: 'plus', start: r2(s1 + conflictContinuitySavingsM), end: r2(s1 + conflictContinuitySavingsM + productivityGainM), value: productivityGainM },
      { key: 'totalValue', type: 'final', start: 0, end: totalEconomicBenefitM, value: totalEconomicBenefitM }
    ];

    var overallBandAr = overallBand === 'Platinum' ? 'بلاتيني' : (overallBand === 'High Green' ? 'أخضر مرتفع' : (overallBand === 'Mid Green' ? 'أخضر متوسط' : 'أخضر منخفض'));
    var headlineEn = 'Executive Conclusion: Across ' + headcount.toLocaleString('en-US') + ' synthetic employees (' + saudiPct + '% Saudization · ' + overallBand + '), gating ' + (retireCutoffMonths === 12 ? ret12 : (retireCutoffMonths === 24 ? ret24 : ret36)) + ' retiring staff avoids SAR ' + avoidedRetireWasteM.toFixed(1) + 'M in wasted training, while conflict-free placement eliminates ' + placement.resolvedCount + ' of ' + placement.baseConflicts + ' unit leadership clashes — generating SAR ' + totalEconomicBenefitM.toFixed(1) + 'M total ROI impact.';
    var headlineAr = 'الخلاصة التنفيذية: عبر ' + headcount.toLocaleString('en-US') + ' موظف استرشادي (سعودة ' + saudiPct + '% · ' + overallBandAr + ')، يمنع ضبط تأهيل المقبلين على التقاعد هدراً بقيمة ' + avoidedRetireWasteM.toFixed(1) + ' مليون ريال، كما تحسم الجدولة الذكية ' + placement.resolvedCount + ' من أصل ' + placement.baseConflicts + ' تعارضاً قيادياً — بعائد إجمالي قدره ' + totalEconomicBenefitM.toFixed(1) + ' مليون ريال.';

    return {
      regions: regionsEnriched,
      families: data.families || [],
      placement: placement,
      waterfall: waterfall,
      headline_en: headlineEn,
      headline_ar: headlineAr,
      simParams: {
        saudiTargetPct: saudiTargetPct,
        retireCutoffMonths: retireCutoffMonths,
        conflictSolverOn: conflictSolverOn,
        reallocationLiftPct: reallocationLiftPct
      },
      kpis: {
        headcount: headcount,
        saudiCount: saudiCount,
        saudiPct: saudiPct,
        overallBand: overallBand,
        hiresPlatinum: hiresPlatinum,
        hiresTarget: hiresTarget,
        retire12m: ret12,
        retire24m: ret24,
        retire36m: ret36,
        grossTrainM: grossTrainM,
        avoidedRetireWasteM: avoidedRetireWasteM,
        netOptimizedBudgetM: netOptimizedBudgetM,
        baseConflicts: placement.baseConflicts,
        postConflicts: placement.postConflicts,
        resolvedConflicts: placement.resolvedCount,
        conflictContinuitySavingsM: conflictContinuitySavingsM,
        productivityGainM: productivityGainM,
        totalEconomicBenefitM: totalEconomicBenefitM,
        trainingRoiPct: trainingRoiPct
      }
    };
  }

  return {
    nitaqatBand: nitaqatBand,
    solvePlacements: solvePlacements,
    computeWorkforce: computeWorkforce
  };
}));
