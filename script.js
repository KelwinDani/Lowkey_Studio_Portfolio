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
(function initScrollReveal() {
  const revealEls = document.querySelectorAll('[data-reveal]');
  if (!revealEls.length) return;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { rootMargin: '0px 0px -10% 0px', threshold: 0 }
  );

  revealEls.forEach((el) => observer.observe(el));
})();

/* ════════════════════════════════════════════════════════════════════════════════
   3. NAVIGATION — SCROLL-LINKED GLASS HEADER
   ═════════════════════════════════════════════════════════════════════ */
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

/* ════════════════════════════════════════════════════════════════
   PHASE 2 — REELS SHOWCASE ENGINE
   Video Fallbacks · Autoplay Observer · Filter · Lightbox
   ════════════════════════════════════════════════════════════════ */

/* ─── Curated reels data (rendered into the horizontal track) ─────── */
const REELS = [
  {
    title: 'Night Run // Erode Bypass',
    specs: '4K 60FPS • MOBILE RIG',
    category: 'automotive',
    cover: './assets/covers/reel-01.jpg',
    instagramUrl: 'https://www.instagram.com/low_key.studio',
  },
  {
    title: 'Temple Town Monsoons',
    specs: 'LOG PROFILE • HANDHELD',
    category: 'commercial',
    cover: './assets/covers/reel-02.jpg',
    instagramUrl: 'https://www.instagram.com/low_key.studio',
  },
  {
    title: 'Velvet & Brass // Sangeet Cut',
    specs: 'GIMBAL • NATURAL LIGHT',
    category: 'events',
    cover: './assets/covers/reel-03.jpg',
    instagramUrl: 'https://www.instagram.com/low_key.studio',
  },
  {
    title: 'Apex Apex // Hill Climb Spec',
    specs: '120FPS SLO-MO • SOUND DESIGN',
    category: 'automotive',
    cover: './assets/covers/reel-04.jpg',
    instagramUrl: 'https://www.instagram.com/low_key.studio',
  },
  {
    title: 'Filter Kaapi & Morning Mist',
    specs: 'MACRO • COLOR GRADED',
    category: 'commercial',
    cover: './assets/covers/reel-05.jpg',
    instagramUrl: 'https://www.instagram.com/low_key.studio',
  },
  {
    title: 'Afterhours // Neon Portrait',
    specs: 'LOW-LIGHT • ANAMORPHIC LENS',
    category: 'events',
    cover: './assets/covers/reel-06.jpg',
    instagramUrl: 'https://www.instagram.com/low_key.studio',
  },
];

/* ─── Render reels from REELS array into the horizontal track ─────── */
(function renderReels() {
  const grid = document.getElementById('reels-grid');
  if (!grid) return;

  const countEl = document.querySelector('.filter-count');

  const buildCard = (reel, index) => {
    const article = document.createElement('article');
    article.className = 'reel-card';
    article.dataset.category = reel.category;
    article.dataset.title = reel.title;
    article.dataset.specs = reel.specs;
    article.tabIndex = 0;
    article.role = 'button';
    article.ariaLabel = `Open ${reel.title} on Instagram`;
    article.style.scrollSnapAlign = 'start';

    article.innerHTML = `
      <div class="reel-card-inner">
        <div class="reel-cover-wrap">
          <img
            class="reel-cover"
            src="${reel.cover}"
            alt="${reel.title}"
            loading="lazy"
            decoding="async"
          />
          <div class="reel-cover-fallback" aria-hidden="true">
            <div class="reel-cover-reticle"></div>
            <span class="reel-cover-badge">COVER ${index + 1}</span>
          </div>
        </div>
        <div class="reel-hud-top">
          <span class="reel-duration">9:16</span>
        </div>
        <div class="reel-hud-bottom">
          <div class="reel-scrim"></div>
          <div class="reel-meta">
            <span class="reel-tech-tag">${reel.specs}</span>
            <h3 class="reel-title-card">${reel.title}</h3>
            <span class="reel-watch-cue">Open on Instagram ↗</span>
          </div>
        </div>
      </div>
    `;

    // Toggle cover image vs. dark fallback placeholder
    const coverImg = article.querySelector('.reel-cover');
    const coverFallback = article.querySelector('.reel-cover-fallback');
    coverImg.addEventListener('load', () => {
      coverFallback.style.display = 'none';
    }, { once: true });
    coverImg.addEventListener('error', () => {
      coverImg.style.display = 'none';
      coverFallback.style.display = 'flex';
    }, { once: true });
    // Cover already cached/complete before listener attached
    if (coverImg.complete && coverImg.naturalHeight === 0) {
      coverImg.dispatchEvent(new Event('error'));
    }

    // Open Instagram URL in a new tab
    const openInstagram = () => {
      window.open(reel.instagramUrl, '_blank', 'noopener,noreferrer');
    };
    article.addEventListener('click', openInstagram);
    article.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openInstagram();
      }
    });

    return article;
  };

  const render = (filter) => {
    grid.innerHTML = '';
    const filtered = filter === 'all' ? REELS : REELS.filter((r) => r.category === filter);

    filtered.forEach((reel, index) => {
      grid.appendChild(buildCard(reel, index));
    });

    if (countEl) {
      countEl.textContent = `(${filtered.length.toString().padStart(2, '0')})`;
    }
    updateButtonStates();
  };

  // Scroll arrow buttons
  const prevBtn = document.querySelector('.reel-scroll-prev');
  const nextBtn = document.querySelector('.reel-scroll-next');
  const SCROLL_STEP = 360;

  const updateButtonStates = () => {
    const atStart = grid.scrollLeft <= 1;
    const atEnd = grid.scrollLeft >= grid.scrollWidth - grid.clientWidth - 1;
    if (prevBtn) {
      prevBtn.disabled = atStart;
      prevBtn.setAttribute('aria-disabled', String(atStart));
    }
    if (nextBtn) {
      nextBtn.disabled = atEnd;
      nextBtn.setAttribute('aria-disabled', String(atEnd));
    }
  };

  if (prevBtn) {
    prevBtn.addEventListener('click', () => {
      grid.scrollBy({ left: -SCROLL_STEP, behavior: 'smooth' });
    });
  }
  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      grid.scrollBy({ left: SCROLL_STEP, behavior: 'smooth' });
    });
  }

  // Keep disabled/dimmed state in sync on scroll and resize
  grid.addEventListener('scroll', updateButtonStates, { passive: true });
  window.addEventListener('resize', updateButtonStates, { passive: true });
  updateButtonStates();

  // Initial render
  render('all');

  // Expose render globally so the filter pills can re-render
  window.renderReelsFiltered = render;
})();

/* ─── P2.1  PER-CARD VIDEO ERROR FALLBACK ─────────────────────── */
(function initReelVideoFallbacks() {
  document.querySelectorAll('.reel-card').forEach(card => {
    const inner   = card.querySelector('.reel-card-inner');
    const video   = card.querySelector('.reel-video');
    const fallback = card.querySelector('.reel-fallback');
    if (!video || !inner || !fallback) return;

    const applyFallback = () => {
      inner.classList.add('has-error');
      fallback.style.opacity = '1';
      fallback.style.pointerEvents = 'auto';
    };

    video.addEventListener('error', applyFallback, { once: true });

    // Also catch MediaError when src resolves but codec fails
    video.addEventListener('stalled', () => {
      // Give a brief moment for recovery before applying fallback
      setTimeout(() => {
        if (video.readyState === 0) applyFallback();
      }, 2500);
    }, { once: true });

    // If already errored before script ran (e.g. cached 404)
    if (video.error) applyFallback();
  });
})();

/* ─── P2.2  INLINE AUDIO TOGGLE ──────────────────────────────── */
(function initReelAudioToggles() {
  document.querySelectorAll('.reel-audio-btn').forEach(btn => {
    btn.addEventListener('click', e => {
      // Stop propagation so we don't open the lightbox
      e.stopPropagation();

      const card  = btn.closest('.reel-card');
      const video = card && card.querySelector('.reel-video');
      if (!video) return;

      const nowMuted = btn.dataset.muted === 'true';
      video.muted = nowMuted; // was muted → unmute, was unmuted → mute
      if (!video.paused) {
        // ensure video is playing when user toggles audio
      }
      const nextMuted = !nowMuted;
      btn.dataset.muted = String(nextMuted);
      video.muted = nextMuted;
      btn.setAttribute('aria-label', nextMuted ? 'Unmute reel audio' : 'Mute reel audio');
    });
  });
})();

/* ─── P2.3  BANDWIDTH-SMART AUTOPLAY (IntersectionObserver) ───── */
(function initReelAutoplay() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const videos  = document.querySelectorAll('.reel-video');
  if (!videos.length) return;

  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      const video = entry.target;
      // Skip autoplay for reduced-motion users — they click to play in lightbox
      if (reduced) { video.pause(); return; }

      if (entry.isIntersecting) {
        video.play().catch(() => {
          // Browser blocked autoplay — do nothing, card still looks great
        });
      } else {
        video.pause();
      }
    });
  }, { threshold: 0.45 });

  videos.forEach(v => observer.observe(v));
})();

/* ─── P2.4  CATEGORY FILTER (re-renders horizontal track) ─────────── */
(function initReelFilter() {
  const pills = document.querySelectorAll('.filter-pill');
  if (!pills.length || typeof window.renderReelsFiltered !== 'function') return;

  pills.forEach(pill => {
    pill.addEventListener('click', () => {
      const filter = pill.dataset.filter;

      // Update ARIA + active class
      pills.forEach(p => {
        p.classList.remove('is-active');
        p.setAttribute('aria-selected', 'false');
      });
      pill.classList.add('is-active');
      pill.setAttribute('aria-selected', 'true');

      // Re-render the horizontal track with the filtered set
      window.renderReelsFiltered(filter);
    });
  });
})();

/* ─── P2.5  FULL-SCREEN LIGHTBOX ─────────────────────────────── */
(function initReelLightbox() {
  const lightbox      = document.getElementById('reel-lightbox');
  const backdrop      = document.getElementById('lightbox-backdrop');
  const closeBtn      = document.getElementById('lightbox-close');
  const lbVideo       = document.getElementById('lightbox-video');
  const lbFallback    = document.getElementById('lightbox-fallback');
  const lbTitle       = document.getElementById('lightbox-title');
  const lbTechTag     = document.getElementById('lightbox-tech-tag');
  const lbDuration    = document.getElementById('lightbox-duration');
  const lbWaCta       = document.getElementById('lightbox-wa-cta');
  const cards         = document.querySelectorAll('.reel-card');

  if (!lightbox || !lbVideo) return;

  let lastFocused = null; // for focus restoration on close

  /* ── Open ── */
  const openLightbox = (card) => {
    const title    = card.dataset.title    || '';
    const meta     = card.dataset.meta     || '';
    const duration = card.dataset.duration || '';
    const src      = card.dataset.src      || '';

    // Populate metadata
    if (lbTitle)    lbTitle.textContent    = title;
    if (lbTechTag)  lbTechTag.textContent  = meta;
    if (lbDuration) lbDuration.textContent = duration;

    // WhatsApp CTA with reel title interpolated
    if (lbWaCta) {
      const encoded = encodeURIComponent(title);
      lbWaCta.href = `https://wa.me/919487354961?text=Hi%20low_key.studio%2C%20I%20loved%20the%20%22${encoded}%22%20reel%20and%20want%20something%20similar.`;
    }

    // Set video source; handle missing asset gracefully
    lbVideo.src = src;
    lbFallback.classList.remove('is-visible');

    lbVideo.addEventListener('error', () => {
      lbFallback.classList.add('is-visible');
    }, { once: true });

    // Show the lightbox
    lightbox.hidden = false;
    lightbox.removeAttribute('aria-hidden');
    // Trigger CSS transitions
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        lightbox.classList.add('is-open');
      });
    });

    document.body.style.overflow = 'hidden';
    lastFocused = document.activeElement;

    // Attempt unmuted autoplay inside lightbox
    lbVideo.muted = false;
    lbVideo.play().catch(() => {
      lbVideo.muted = true;
      lbVideo.play().catch(() => {});
    });

    // Focus the close button for keyboard users
    setTimeout(() => closeBtn && closeBtn.focus(), 80);
  };

  /* ── Close ── */
  const closeLightbox = () => {
    lightbox.classList.remove('is-open');

    // Wait for animation before removing from DOM flow
    lightbox.addEventListener('transitionend', () => {
      lightbox.hidden = true;
      lightbox.setAttribute('aria-hidden', 'true');
    }, { once: true });

    // Pause & reset video
    lbVideo.pause();
    lbVideo.src = '';
    lbFallback.classList.remove('is-visible');

    document.body.style.overflow = '';

    // Return focus
    if (lastFocused) {
      lastFocused.focus();
      lastFocused = null;
    }
  };

  /* ── Close triggers ── */
  if (closeBtn) closeBtn.addEventListener('click', closeLightbox);

  if (backdrop) backdrop.addEventListener('click', closeLightbox);

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && lightbox.classList.contains('is-open')) {
      closeLightbox();
    }
  });

  /* ── Tab-trap inside lightbox (accessibility) ── */
  lightbox.addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    const focusable = Array.from(
      lightbox.querySelectorAll('button, a, [tabindex]:not([tabindex="-1"])')
    ).filter(el => !el.closest('[hidden]') && el.offsetParent !== null);

    if (!focusable.length) return;
    const first = focusable[0];
    const last  = focusable[focusable.length - 1];

    if (e.shiftKey) {
      if (document.activeElement === first) {
        e.preventDefault();
        last.focus();
      }
    } else {
      if (document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });
})();

/* ════════════════════════════════════════════════════════════════
   PHASE 3 — INTERACTIVE SCOPE CATALOG & WHATSAPP BRIEF BUILDER
   Reactive State · Live Slate Preview · Dynamic WhatsApp URL
   ════════════════════════════════════════════════════════════════ */

(function initScopeCatalog() {
  'use strict';

  // ─── DOM Elements ───────────────────────────────────────────────
  const categoryButtons = document.querySelectorAll('[data-group="shoot-type"] .scope-pill');
  const daysButtons     = document.querySelectorAll('[data-group="shoot-days"] .scope-pill');
  const reelsButtons    = document.querySelectorAll('[data-group="reels-count"] .scope-pill');
  const notesTextarea   = document.getElementById('shoot-description');
  const referenceInput  = document.getElementById('shoot-reference');
  const charCounter     = document.getElementById('char-counter');

  // Live preview elements
  const previewCategory = document.getElementById('preview-category');
  const previewDays     = document.getElementById('preview-days');
  const previewReels    = document.getElementById('preview-reels');
  const waPreviewText   = document.getElementById('whatsapp-preview-text');

  // CTA buttons
  const waBtn        = document.getElementById('whatsapp-quote-btn');
  const copyBriefBtn = document.getElementById('copy-brief-btn');

  if (!categoryButtons.length || !daysButtons.length || !reelsButtons.length ||
      !notesTextarea || !waBtn) {
    console.warn('[Phase 3] Required elements not found — skipping catalog init.');
    return;
  }

  // ─── Reactive State ─────────────────────────────────────────────
  const state = {
    category: 'Wedding / Sangeet',  // matches the default is-selected pill
    days:     '2',                  // matches the default is-selected pill
    reels:    '5+',                 // matches the default is-selected pill
    notes:    '',                   // empty by default
    reference: '',                  // optional reference reel link
  };

  // ─── Helper: Toggle Active State ───────────────────────────────
  const setActivePill = (buttons, activeButton, value) => {
    buttons.forEach(btn => {
      btn.classList.remove('is-selected');
      btn.setAttribute('aria-checked', 'false');
    });
    activeButton.classList.add('is-selected');
    activeButton.setAttribute('aria-checked', 'true');
  };

  // ─── Build WhatsApp Message Text ────────────────────────────────
  const buildWhatsAppMessage = () => {
    const notesDisplay = state.notes.trim() || 'Open to creative direction';
    const referenceLine = state.reference.trim()
      ? `\n• Reference / Example Reel: ${state.reference.trim()}`
      : '';
    return `Hey low_key.studio! I'd like to discuss a custom shoot:

• Category: ${state.category}
• Shoot Duration: ${state.days} Day(s)
• Reels Deliverable: ${state.reels} Reel(s)
• Brief / Vision: ${notesDisplay}${referenceLine}`;
  };

  // ─── Build WhatsApp URL ─────────────────────────────────────────
  const buildWhatsAppUrl = () => {
    const message = buildWhatsAppMessage();
    const encoded = encodeURIComponent(message);
    return `https://wa.me/919487354961?text=${encoded}`;
  };

  // ─── Update Live Slate Receipt Preview ─────────────────────────
  const updateSlatePreview = () => {
    // Update receipt readout
    if (previewCategory) previewCategory.textContent = state.category;
    if (previewDays)     previewDays.textContent     = `${state.days} Day${state.days === '1' ? '' : 's'}`;
    if (previewReels)    previewReels.textContent    = `${state.reels} Reel${state.reels === '1' ? '' : 's'}`;

    // Update WhatsApp preview text
    if (waPreviewText) {
      waPreviewText.textContent = buildWhatsAppMessage();
    }

    // Update WhatsApp button href
    if (waBtn) {
      waBtn.href = buildWhatsAppUrl();
    }
  };

  // ─── Category Pills (single-select) ─────────────────────────────
  categoryButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const value = btn.dataset.value;
      if (!value) return;

      setActivePill(categoryButtons, btn, value);
      state.category = value;
      updateSlatePreview();
    });
  });

  // ─── Shoot Days Pills (single-select, 1–7) ──────────────────────
  daysButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const value = btn.dataset.value;
      if (!value) return;

      setActivePill(daysButtons, btn, value);
      state.days = value;
      updateSlatePreview();
    });
  });

  // ─── Reels Count Pills (single-select) ──────────────────────────
  reelsButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const value = btn.dataset.value;
      if (!value) return;

      setActivePill(reelsButtons, btn, value);
      state.reels = value;
      updateSlatePreview();
    });
  });

  // ─── Textarea: Notes / Vision ───────────────────────────────────
  notesTextarea.addEventListener('input', () => {
    state.notes = notesTextarea.value;

    // Update character counter
    const len = state.notes.length;
    const max = parseInt(notesTextarea.getAttribute('maxlength')) || 320;
    if (charCounter) {
      charCounter.textContent = `${len} / ${max}`;
      // Near-limit styling
      if (len > max - 40) {
        charCounter.classList.add('is-near-limit');
      } else {
        charCounter.classList.remove('is-near-limit');
      }
    }

    updateSlatePreview();
  });

  // ─── Reference / Example Reel Link Input ────────────────────────
  referenceInput.addEventListener('input', () => {
    state.reference = referenceInput.value;
    updateSlatePreview();
  });

  // ─── WhatsApp CTA Click ─────────────────────────────────────────
  waBtn.addEventListener('click', (e) => {
    e.preventDefault();
    const url = buildWhatsAppUrl();
    window.open(url, '_blank', 'noopener,noreferrer');
  });

  // ─── Copy Brief to Clipboard ────────────────────────────────────
  if (copyBriefBtn) {
    const originalLabel = copyBriefBtn.querySelector('.copy-btn-label');
    const originalText  = originalLabel ? originalLabel.textContent : 'Copy Brief Text';

    copyBriefBtn.addEventListener('click', async () => {
      const text = buildWhatsAppMessage();

      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(text);
        } else {
          // Fallback for older browsers
          const textarea = document.createElement('textarea');
          textarea.value = text;
          textarea.style.position = 'fixed';
          textarea.style.opacity = '0';
          document.body.appendChild(textarea);
          textarea.select();
          document.execCommand('copy');
          document.body.removeChild(textarea);
        }

        // Success feedback
        copyBriefBtn.classList.add('is-copied');
        if (originalLabel) originalLabel.textContent = 'Copied!';

        // Reset after 2s
        setTimeout(() => {
          copyBriefBtn.classList.remove('is-copied');
          if (originalLabel) originalLabel.textContent = originalText;
        }, 2000);

      } catch (err) {
        console.error('[Phase 3] Copy failed:', err);
        if (originalLabel) {
          originalLabel.textContent = 'Failed to copy';
          setTimeout(() => {
            originalLabel.textContent = originalText;
          }, 2000);
        }
      }
    });
  }

  // ─── Initialize: Render First State ─────────────────────────────
  updateSlatePreview();

  // Set initial char counter
  if (charCounter) {
    charCounter.textContent = '0 / 320';
  }

  console.log('[Phase 3] Scope catalog initialized successfully.');
})();

