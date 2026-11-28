/**
 * low_key.studio — Phase 1 Script
 * Navigation · Directional Scroll Hero Physics · Mobile Drawer
 */

'use strict';

/* ════════════════════════════════════════════════════════════════
   1. UTILITIES
   ════════════════════════════════════════════════════════════════ */

/** Linear interpolation */
const lerp = (a, b, t) => a + (b - a) * t;

/** Clamp a value between min and max */
const clamp = (val, min, max) => Math.min(Math.max(val, min), max);

/** Check user's motion preference */
const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Check if we're in mobile viewport */
const isMobile = () => window.innerWidth < 768;

/* ════════════════════════════════════════════════════════════════
   2. HERO IMAGE — GRACEFUL FALLBACK
   ════════════════════════════════════════════════════════════════ */
(function initHeroImageFallback() {
  const img = document.getElementById('hero-image');
  if (!img) return;

  img.addEventListener('error', () => {
    // Image failed to load — hide the broken img element.
    // The .hero-media background gradient defined in CSS takes over.
    img.style.display = 'none';
  }, { once: true });

  // If the image was already in error state before this script ran
  // (e.g. cached 404), trigger the handler manually.
  if (img.complete && img.naturalWidth === 0) {
    img.dispatchEvent(new Event('error'));
  }
})();

/* ════════════════════════════════════════════════════════════════
   3. NAVIGATION — SCROLL-LINKED GLASS HEADER
   ════════════════════════════════════════════════════════════════ */
(function initNavScroll() {
  const header = document.getElementById('site-header');
  if (!header) return;

  let ticking = false;

  const updateHeader = () => {
    if (window.scrollY > 40) {
      header.classList.add('is-scrolled');
    } else {
      header.classList.remove('is-scrolled');
    }
    ticking = false;
  };

  window.addEventListener('scroll', () => {
    if (!ticking) {
      window.requestAnimationFrame(updateHeader);
      ticking = true;
    }
  }, { passive: true });

  // Set initial state
  updateHeader();
})();

/* ════════════════════════════════════════════════════════════════
   4. MOBILE DRAWER MENU
   ════════════════════════════════════════════════════════════════ */
(function initMobileDrawer() {
  const hamburger = document.getElementById('hamburger');
  const drawer    = document.getElementById('mobile-drawer');
  if (!hamburger || !drawer) return;

  // All anchor links inside the drawer
  const drawerLinks = drawer.querySelectorAll('a[href^="#"], a.drawer-link');

  let isOpen = false;

  const openDrawer = () => {
    isOpen = true;
    drawer.hidden = false;

    // Force a reflow so the CSS transition fires from the hidden → visible state
    drawer.getBoundingClientRect();

    hamburger.setAttribute('aria-expanded', 'true');
    hamburger.setAttribute('aria-label', 'Close navigation menu');
    document.body.style.overflow = 'hidden';

    // Trap focus: move to first focusable element in drawer
    const firstLink = drawer.querySelector('.drawer-link');
    if (firstLink) firstLink.focus();
  };

  const closeDrawer = () => {
    isOpen = false;
    hamburger.setAttribute('aria-expanded', 'false');
    hamburger.setAttribute('aria-label', 'Open navigation menu');
    document.body.style.overflow = '';

    // Wait for slide-out transition before re-adding hidden
    drawer.addEventListener('transitionend', () => {
      if (!isOpen) {
        drawer.hidden = true;
      }
    }, { once: true });
  };

  const toggleDrawer = () => {
    if (isOpen) closeDrawer();
    else openDrawer();
  };

  hamburger.addEventListener('click', toggleDrawer);

  // Close when any anchor link in the drawer is tapped
  drawerLinks.forEach(link => {
    link.addEventListener('click', () => {
      if (isOpen) closeDrawer();
    });
  });

  // Close on Escape key
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen) {
      closeDrawer();
      hamburger.focus();
    }
  });

  // Close drawer on resize to desktop breakpoint
  window.addEventListener('resize', () => {
    if (!isMobile() && isOpen) closeDrawer();
  }, { passive: true });
})();

/* ════════════════════════════════════════════════════════════════
   5. DIRECTIONAL SCROLL PHYSICS — KINETIC HERO TYPOGRAPHY
   ════════════════════════════════════════════════════════════════ */
(function initKineticHero() {
  const heroSection  = document.getElementById('hero');
  const heroImage    = document.getElementById('hero-image');
  const kineticLines = document.querySelectorAll('.kinetic-line[data-scroll-dir]');

  if (!heroSection || kineticLines.length === 0) return;

  // Per-line interpolated X positions
  const state = Array.from(kineticLines).map(() => ({
    currentX: 0,
    targetX:  0,
  }));

  // Lerp factor — controls the "stickiness/inertia" feel
  const LERP_FACTOR = 0.08;

  // Max translation caps
  const MAX_DESKTOP = 140; // px
  const MAX_MOBILE  = 65;  // px

  // Parallax factor for the hero image
  const IMAGE_PARALLAX = 0.18;

  let rafId = null;
  let lastScrollY = window.scrollY;

  /**
   * Map scrollY within the hero section to a [0, 1] progress value.
   * Progress = 0 at top of hero, 1 when hero is fully scrolled past.
   */
  const getHeroProgress = () => {
    const heroH = heroSection.offsetHeight || window.innerHeight;
    const scrollY = window.scrollY;
    // Only start moving once the user begins scrolling from top
    return clamp(scrollY / heroH, 0, 1);
  };

  const tick = () => {
    const reduced = prefersReducedMotion();
    const mobile  = isMobile();
    const maxShift = mobile ? MAX_MOBILE : MAX_DESKTOP;
    const progress = getHeroProgress();

    // Target offset: at progress=1, full maxShift applied
    const rawOffset = progress * maxShift;

    kineticLines.forEach((line, i) => {
      const dir = parseFloat(line.dataset.scrollDir) || -1; // -1 or 1

      if (reduced) {
        // Respect prefers-reduced-motion — no transform
        state[i].currentX = 0;
        state[i].targetX  = 0;
        line.style.transform = '';
        return;
      }

      state[i].targetX = rawOffset * dir;
      state[i].currentX = lerp(state[i].currentX, state[i].targetX, LERP_FACTOR);

      // Round to 2dp to avoid sub-pixel jitter triggering constant repaints
      const x = Math.round(state[i].currentX * 100) / 100;
      line.style.transform = `translate3d(${x}px, 0, 0)`;
    });

    // Hero image subtle vertical parallax
    if (heroImage && heroImage.style.display !== 'none' && !reduced) {
      const scrollY = window.scrollY;
      const yShift  = scrollY * IMAGE_PARALLAX;
      heroImage.style.transform = `translate3d(0, ${yShift}px, 0) scale(1.06)`;
    }

    lastScrollY = window.scrollY;
    rafId = requestAnimationFrame(tick);
  };

  // Start the rAF loop
  rafId = requestAnimationFrame(tick);

  // Pause loop when page is hidden; resume when visible (battery/CPU courtesy)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(rafId);
    } else {
      rafId = requestAnimationFrame(tick);
    }
  });
})();

/* ════════════════════════════════════════════════════════════════
   6. OVERFLOW GUARD
   Ensures no horizontal scroll creep from kinetic text on mobile.
   Runs once on load and on resize debounce.
   ════════════════════════════════════════════════════════════════ */
(function initOverflowGuard() {
  const check = () => {
    const overflowing =
      document.documentElement.scrollWidth > window.innerWidth;
    if (overflowing) {
      // If somehow something broke, log to console in dev — no user harm.
      // The CSS overflow-x: hidden on body is the primary guard.
      console.warn('[low_key.studio] Horizontal overflow detected — scrollWidth:',
        document.documentElement.scrollWidth, 'innerWidth:', window.innerWidth);
    }
  };

  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(check, 250);
  }, { passive: true });

  // Check once after fonts/layout settle
  window.addEventListener('load', check, { once: true });
})();

/* ════════════════════════════════════════════════════════════════
   7. ACTIVE NAV LINK HIGHLIGHTING (smooth UX polish)
   ════════════════════════════════════════════════════════════════ */
(function initActiveNavLinks() {
  const sections  = document.querySelectorAll('section[id]');
  const navLinks  = document.querySelectorAll('.nav-link');
  if (!sections.length || !navLinks.length) return;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      const id = entry.target.id;
      navLinks.forEach(link => {
        const href = link.getAttribute('href');
        if (href === `#${id}`) {
          link.style.color = 'var(--text-primary)';
        } else {
          link.style.color = '';
        }
      });
    });
  }, {
    rootMargin: `-${72}px 0px -55% 0px`,
    threshold: 0,
  });

  sections.forEach(s => observer.observe(s));
})();

/* ════════════════════════════════════════════════════════════════
   8. CURRENT YEAR (footer copyright auto-update)
   ════════════════════════════════════════════════════════════════ */
(function setCurrentYear() {
  // The HTML already has 2026 hardcoded; this future-proofs it.
  const yearEls = document.querySelectorAll('.footer-year');
  const year = new Date().getFullYear();
  yearEls.forEach(el => { el.textContent = year; });
})();
