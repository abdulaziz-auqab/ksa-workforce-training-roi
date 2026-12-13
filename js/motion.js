(function (root) {
  'use strict';

  function prefersReducedMotion() {
    return typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function hasGsap() {
    return typeof root.gsap !== 'undefined' && !prefersReducedMotion();
  }

  function animateEntrance() {
    if (!hasGsap()) return;
    root.gsap.fromTo(
      '.answer-banner, .kpi-card',
      { y: 10, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.4, stagger: 0.04, ease: 'power2.out', clearProps: 'transform,opacity' }
    );
  }

  function animateTabSwitch(panelEl) {
    if (!hasGsap() || !panelEl) return;
    root.gsap.fromTo(
      panelEl,
      { y: 8, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.24, ease: 'power2.out', clearProps: 'transform,opacity' }
    );
  }

  function animateChartBars(containerEl) {
    if (!hasGsap() || !containerEl) return;
    var bars = containerEl.querySelectorAll('.wf-bar');
    if (bars.length) {
      root.gsap.fromTo(
        bars,
        { scaleY: 0, transformOrigin: '50% 100%' },
        { scaleY: 1, duration: 0.42, stagger: 0.045, ease: 'power2.out', clearProps: 'transform' }
      );
    }
  }

  root.WorkforceMotion = {
    prefersReducedMotion: prefersReducedMotion,
    animateEntrance: animateEntrance,
    animateTabSwitch: animateTabSwitch,
    animateChartBars: animateChartBars
  };
}(typeof self !== 'undefined' ? self : this));
