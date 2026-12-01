/**
 * Bhoite Misal & South Indian — Interactive Site Behaviour
 * Handles: unified menu rendering (WebP + JPG fallback), 7-category filtering,
 * horizontal mobile tab centering, live English/Marathi search,
 * mobile navigation drawer, gallery lightbox, and dynamic footer year.
 */
(function () {
  'use strict';

  const categories = Array.isArray(window.BHOITE_MENU_CATEGORIES)
    ? window.BHOITE_MENU_CATEGORIES
    : [];

  // DOM Elements
  const header = document.querySelector('.site-header');
  const mobileToggle = document.getElementById('mobile-menu-toggle');
  const mobileDrawer = document.getElementById('mobile-nav-drawer');
  const mobileLinks = document.querySelectorAll('.mobile-nav-link');
  const navLinks = document.querySelectorAll('.nav-link');

  const menuCatalogEl = document.getElementById('menu-catalog');
  const menuEmptyEl = document.getElementById('menu-empty-state');
  const menuStatusEl = document.getElementById('menu-results-status');
  const filterTabs = document.querySelectorAll('.filter-tab');
  const searchInput = document.getElementById('menu-search-input');
  const searchClearBtn = document.getElementById('menu-search-clear');
  const resetFiltersBtn = document.getElementById('reset-menu-filters');

  const galleryButtons = document.querySelectorAll('.gallery-item');
  const viewOriginalMenuBtn = document.getElementById('view-printed-menu-btn');

  const lightbox = document.getElementById('lightbox');
  const lightboxBackdrop = document.getElementById('lightbox-backdrop');
  const lightboxClose = document.getElementById('lightbox-close');
  const lightboxPrev = document.getElementById('lightbox-prev');
  const lightboxNext = document.getElementById('lightbox-next');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxCaptionMr = document.getElementById('lightbox-caption-mr');
  const lightboxCaptionTitle = document.getElementById('lightbox-caption-title');

  const currentYearEl = document.getElementById('current-year');

  // State
  let activeCategory = 'all';
  let searchQuery = '';
  let lightboxMode = 'gallery'; // 'gallery' | 'single'
  let activeGalleryIndex = 0;
  let lastFocusedEl = null;

  // Build gallery slide list directly from DOM so captions/alts stay in sync
  const gallerySlides = Array.from(galleryButtons).map((btn) => {
    const img = btn.querySelector('img');
    const source = btn.querySelector('source[type="image/webp"]');
    const mr = btn.querySelector('.gallery-caption strong');
    const title = btn.querySelector('.gallery-caption span');
    return {
      src: (source && source.getAttribute('srcset')) || (img ? img.getAttribute('src') : ''),
      fallbackSrc: img ? img.getAttribute('src') : '',
      alt: img ? img.getAttribute('alt') : '',
      marathi: mr ? mr.textContent : '',
      title: title ? title.textContent : ''
    };
  });

  // Bespoke SVG culinary artwork for items awaiting dedicated AI photo quota reset
  function createCulinarySvg(kind) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 120 90');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2.1');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');

    const shapesByKind = {
      'pav-bhaji': [
        { tag: 'ellipse', attrs: { cx: '46', cy: '54', rx: '24', ry: '11' } },
        { tag: 'path', attrs: { d: 'M22 54c0 11 11 17 24 17s24-6 24-17' } },
        { tag: 'rect', attrs: { x: '40', y: '47', width: '10', height: '8', rx: '2' } },
        { tag: 'rect', attrs: { x: '74', y: '41', width: '24', height: '16', rx: '5' } },
        { tag: 'path', attrs: { d: 'M74 49h24' } },
        { tag: 'path', attrs: { d: 'M36 33c0-5 4-5 4-10M48 31c0-5 4-5 4-10' } }
      ],
      'puri-bhaji': [
        { tag: 'ellipse', attrs: { cx: '42', cy: '50', rx: '18', ry: '13' } },
        { tag: 'ellipse', attrs: { cx: '56', cy: '58', rx: '17', ry: '12' } },
        { tag: 'path', attrs: { d: 'M74 44h26a13 13 0 0 1-26 0Z' } },
        { tag: 'path', attrs: { d: 'M82 34c0-4 3-4 3-8M92 34c0-4 3-4 3-8' } }
      ],
      'kanda-bhaji': [
        { tag: 'path', attrs: { d: 'M24 56h72a36 16 0 0 1-72 0Z' } },
        { tag: 'path', attrs: { d: 'M34 55c4-14 14-20 26-18 10-7 22-3 26 18' } },
        { tag: 'path', attrs: { d: 'M46 43c4-6 10-8 16-4M58 49c6-5 12-4 17 2' } }
      ],
      'sabudana-vada': [
        { tag: 'ellipse', attrs: { cx: '45', cy: '55', rx: '17', ry: '10' } },
        { tag: 'ellipse', attrs: { cx: '73', cy: '50', rx: '17', ry: '10' } },
        { tag: 'ellipse', attrs: { cx: '60', cy: '63', rx: '17', ry: '10' } },
        { tag: 'circle', attrs: { cx: '41', cy: '54', r: '1.2' } },
        { tag: 'circle', attrs: { cx: '49', cy: '56', r: '1.2' } },
        { tag: 'circle', attrs: { cx: '72', cy: '49', r: '1.2' } }
      ],
      'sheera-upma': [
        { tag: 'path', attrs: { d: 'M28 48h64a32 22 0 0 1-64 0Z' } },
        { tag: 'path', attrs: { d: 'M34 48c6-12 18-16 26-16s20 4 26 16' } },
        { tag: 'path', attrs: { d: 'M52 24c0-4 3-4 3-8M64 24c0-4 3-4 3-8' } }
      ],
      'bun-maska': [
        { tag: 'path', attrs: { d: 'M28 50c0-15 14-22 32-22s32 7 32 22Z' } },
        { tag: 'path', attrs: { d: 'M26 56h68c0 9-12 14-34 14s-34-5-34-14Z' } },
        { tag: 'path', attrs: { d: 'M27 53h66' } },
        { tag: 'rect', attrs: { x: '49', y: '44', width: '22', height: '7', rx: '2' } }
      ],
      'coffee': [
        { tag: 'path', attrs: { d: 'M38 36h36v22a16 16 0 0 1-16 16h-4a16 16 0 0 1-16-16Z' } },
        { tag: 'path', attrs: { d: 'M74 41h7a7 7 0 0 1 0 14h-7' } },
        { tag: 'path', attrs: { d: 'M30 74h52' } },
        { tag: 'path', attrs: { d: 'M48 27c0-5 4-5 4-10M60 27c0-5 4-5 4-10' } }
      ],
      'water-bottle': [
        { tag: 'rect', attrs: { x: '52', y: '14', width: '16', height: '7', rx: '2' } },
        { tag: 'path', attrs: { d: 'M54 21v6l-9 9v34a6 6 0 0 0 6 6h18a6 6 0 0 0 6-6V36l-9-9v-6' } },
        { tag: 'path', attrs: { d: 'M45 46h30M45 56h30' } }
      ]
    };

    const items = shapesByKind[kind] || shapesByKind['sheera-upma'];
    items.forEach((shape) => {
      const node = document.createElementNS(ns, shape.tag);
      Object.entries(shape.attrs).forEach(([k, v]) => node.setAttribute(k, v));
      svg.appendChild(node);
    });

    return svg;
  }

  function handleImageError(imgEl, fallbackSrc) {
    imgEl.addEventListener('error', function onError() {
      if (fallbackSrc && imgEl.src !== fallbackSrc) {
        imgEl.src = fallbackSrc;
        return;
      }
      imgEl.removeEventListener('error', onError);
      imgEl.style.display = 'none';
      const parent = imgEl.closest('.menu-card-media');
      if (parent) parent.classList.add('has-img-fallback');
    });
  }

  function createMenuCard(item) {
    const card = document.createElement('article');
    card.className = 'menu-card';

    const media = document.createElement('div');
    media.className = 'menu-card-media';

    if (item.image) {
      const picture = document.createElement('picture');
      if (item.webp) {
        const source = document.createElement('source');
        source.srcset = item.webp;
        source.type = 'image/webp';
        picture.appendChild(source);
      }

      const img = document.createElement('img');
      img.src = item.image;
      img.alt = `${item.name} (${item.marathi}) — Bhoite Misal & South Indian`;
      img.loading = 'lazy';
      img.decoding = 'async';
      handleImageError(img);
      picture.appendChild(img);
      media.appendChild(picture);

      if (item.badge) {
        const badge = document.createElement('span');
        badge.className = 'menu-card-badge';
        badge.textContent = item.badge;
        media.appendChild(badge);
      }
    } else {
      media.classList.add('menu-card-media--art');
      const artFrame = document.createElement('div');
      artFrame.className = 'menu-card-art';

      const artGlyph = document.createElement('div');
      artGlyph.className = 'menu-art-glyph';
      artGlyph.appendChild(createCulinarySvg(item.artKind));

      const artMr = document.createElement('span');
      artMr.className = 'menu-art-marathi';
      artMr.lang = 'mr';
      artMr.textContent = item.marathi;

      artFrame.appendChild(artGlyph);
      artFrame.appendChild(artMr);
      media.appendChild(artFrame);

      if (item.artTag) {
        const badge = document.createElement('span');
        badge.className = 'menu-card-badge';
        badge.textContent = item.artTag;
        media.appendChild(badge);
      }
    }

    const body = document.createElement('div');
    body.className = 'menu-card-body';

    const top = document.createElement('div');
    top.className = 'menu-card-top';

    const names = document.createElement('div');
    names.className = 'menu-card-names';

    const h4 = document.createElement('h4');
    h4.className = 'menu-item-name';
    h4.textContent = item.name;

    const mr = document.createElement('p');
    mr.className = 'menu-item-mr';
    mr.lang = 'mr';
    mr.textContent = item.marathi;

    names.appendChild(h4);
    names.appendChild(mr);

    const price = document.createElement('span');
    price.className = 'menu-item-price';
    price.textContent = `₹${item.price}`;

    top.appendChild(names);
    top.appendChild(price);
    body.appendChild(top);

    if (item.description) {
      const desc = document.createElement('p');
      desc.className = 'menu-item-desc';
      desc.textContent = item.description;
      body.appendChild(desc);
    }

    card.appendChild(media);
    card.appendChild(body);
    return card;
  }

  function matchesQuery(item, query) {
    if (!query) return true;
    const q = query.toLowerCase();
    return (
      item.name.toLowerCase().includes(q) ||
      item.marathi.toLowerCase().includes(q) ||
      (item.description && item.description.toLowerCase().includes(q))
    );
  }

  function renderMenu() {
    if (!menuCatalogEl) return;

    const query = searchQuery.trim();
    const fragment = document.createDocumentFragment();
    let totalShown = 0;

    categories.forEach((cat) => {
      if (activeCategory !== 'all' && cat.id !== activeCategory) {
        return;
      }

      const matchingItems = cat.items.filter((item) => matchesQuery(item, query));
      if (matchingItems.length === 0) {
        return;
      }

      totalShown += matchingItems.length;

      const block = document.createElement('section');
      block.className = 'menu-category-block';
      block.setAttribute('aria-labelledby', `cat-heading-${cat.id}`);

      const headerBar = document.createElement('div');
      headerBar.className = 'category-heading-bar';

      const titleGroup = document.createElement('div');
      titleGroup.className = 'category-title-group';

      const h3 = document.createElement('h3');
      h3.className = 'category-title';
      h3.id = `cat-heading-${cat.id}`;
      h3.textContent = cat.title;

      const mrPill = document.createElement('span');
      mrPill.className = 'category-title-mr';
      mrPill.lang = 'mr';
      mrPill.textContent = cat.marathiTitle;

      titleGroup.appendChild(h3);
      titleGroup.appendChild(mrPill);

      const meta = document.createElement('span');
      meta.className = 'category-meta';
      meta.textContent = `${matchingItems.length} ${matchingItems.length === 1 ? 'item' : 'items'}`;

      headerBar.appendChild(titleGroup);
      headerBar.appendChild(meta);
      block.appendChild(headerBar);

      const grid = document.createElement('div');
      grid.className = 'menu-grid';
      matchingItems.forEach((item) => grid.appendChild(createMenuCard(item)));
      block.appendChild(grid);

      fragment.appendChild(block);
    });

    menuCatalogEl.replaceChildren(fragment);

    if (menuEmptyEl) {
      menuEmptyEl.hidden = totalShown > 0;
    }

    if (menuStatusEl) {
      if (totalShown === 0) {
        menuStatusEl.textContent = 'No matching dishes found';
      } else if (query) {
        menuStatusEl.textContent = `Showing ${totalShown} matching ${totalShown === 1 ? 'dish' : 'dishes'} for “${query}”`;
      } else if (activeCategory === 'all') {
        menuStatusEl.textContent = `Showing all ${totalShown} dishes across ${categories.length} categories`;
      } else {
        const activeCatObj = categories.find((c) => c.id === activeCategory);
        menuStatusEl.textContent = `Showing ${totalShown} ${totalShown === 1 ? 'dish' : 'dishes'} in ${activeCatObj ? activeCatObj.title : ''}`;
      }
    }
  }

  // Category Tabs
  filterTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      activeCategory = tab.getAttribute('data-category') || 'all';
      filterTabs.forEach((t) => {
        const isCurrent = t === tab;
        t.classList.toggle('is-active', isCurrent);
        t.setAttribute('aria-selected', String(isCurrent));
      });
      if (typeof tab.scrollIntoView === 'function') {
        tab.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
      renderMenu();
    });
  });

  // Search Input
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      searchQuery = searchInput.value;
      if (searchClearBtn) {
        searchClearBtn.hidden = searchQuery.trim().length === 0;
      }
      renderMenu();
    });
  }

  if (searchClearBtn) {
    searchClearBtn.addEventListener('click', () => {
      searchQuery = '';
      if (searchInput) {
        searchInput.value = '';
        searchInput.focus();
      }
      searchClearBtn.hidden = true;
      renderMenu();
    });
  }

  if (resetFiltersBtn) {
    resetFiltersBtn.addEventListener('click', () => {
      activeCategory = 'all';
      searchQuery = '';
      if (searchInput) searchInput.value = '';
      if (searchClearBtn) searchClearBtn.hidden = true;
      filterTabs.forEach((t) => {
        const isAll = t.getAttribute('data-category') === 'all';
        t.classList.toggle('is-active', isAll);
        t.setAttribute('aria-selected', String(isAll));
      });
      renderMenu();
    });
  }

  // Mobile Navigation
  function setMobileMenuOpen(open) {
    if (!mobileToggle || !mobileDrawer) return;
    mobileToggle.setAttribute('aria-expanded', String(open));
    mobileToggle.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
    mobileDrawer.hidden = !open;
  }

  if (mobileToggle && mobileDrawer) {
    mobileToggle.addEventListener('click', () => {
      const isExpanded = mobileToggle.getAttribute('aria-expanded') === 'true';
      setMobileMenuOpen(!isExpanded);
    });

    mobileLinks.forEach((link) => {
      link.addEventListener('click', () => setMobileMenuOpen(false));
    });
  }

  // Sticky header elevation & active section tracking
  function updateScrollState() {
    if (!header) return;
    header.classList.toggle('is-scrolled', window.scrollY > 12);
  }
  window.addEventListener('scroll', updateScrollState, { passive: true });
  updateScrollState();

  const observedSections = document.querySelectorAll('main section[id]');
  if ('IntersectionObserver' in window && observedSections.length > 0) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = entry.target.getAttribute('id');
            navLinks.forEach((link) => {
              link.classList.toggle('is-active', link.getAttribute('href') === `#${id}`);
            });
          }
        });
      },
      { rootMargin: '-35% 0px -55% 0px', threshold: 0 }
    );
    observedSections.forEach((sec) => observer.observe(sec));
  }

  // Lightbox Logic (Gallery + Original Menu Photo)
  function openLightbox(slide, mode, index) {
    if (!lightbox || !lightboxImg) return;
    lastFocusedEl = document.activeElement;
    lightboxMode = mode;
    activeGalleryIndex = typeof index === 'number' ? index : 0;

    lightboxImg.src = slide.src;
    lightboxImg.alt = slide.alt;
    handleImageError(lightboxImg, slide.fallbackSrc);
    if (lightboxCaptionMr) {
      lightboxCaptionMr.textContent = slide.marathi || '';
      lightboxCaptionMr.hidden = !slide.marathi;
    }
    if (lightboxCaptionTitle) {
      lightboxCaptionTitle.textContent = slide.title || '';
    }

    const showNav = mode === 'gallery' && gallerySlides.length > 1;
    if (lightboxPrev) lightboxPrev.hidden = !showNav;
    if (lightboxNext) lightboxNext.hidden = !showNav;

    lightbox.hidden = false;
    document.body.style.overflow = 'hidden';
    if (lightboxClose) lightboxClose.focus();
  }

  function closeLightbox() {
    if (!lightbox || lightbox.hidden) return;
    lightbox.hidden = true;
    document.body.style.overflow = '';
    if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
      lastFocusedEl.focus();
    }
  }

  function stepGallery(delta) {
    if (lightboxMode !== 'gallery' || gallerySlides.length === 0) return;
    activeGalleryIndex = (activeGalleryIndex + delta + gallerySlides.length) % gallerySlides.length;
    openLightbox(gallerySlides[activeGalleryIndex], 'gallery', activeGalleryIndex);
  }

  galleryButtons.forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      const slideIdx = Number(btn.getAttribute('data-index'));
      const targetIdx = Number.isNaN(slideIdx) ? idx : slideIdx;
      const slide = gallerySlides[targetIdx];
      if (slide) {
        openLightbox(slide, 'gallery', targetIdx);
      }
    });
  });

  if (viewOriginalMenuBtn) {
    viewOriginalMenuBtn.addEventListener('click', () => {
      openLightbox(
        {
          src: 'assets/original-menu-reference.jpg',
          alt: 'Original printed Marathi menu board of Bhoite Misal and South Indian, Patas',
          marathi: 'भोईटे मिसळ & साऊथ इंडियन — मूळ मेन्यू कार्ड',
          title: 'Original Printed Menu Reference'
        },
        'single',
        0
      );
    });
  }

  if (lightboxClose) lightboxClose.addEventListener('click', closeLightbox);
  if (lightboxBackdrop) lightboxBackdrop.addEventListener('click', closeLightbox);
  if (lightboxPrev) lightboxPrev.addEventListener('click', () => stepGallery(-1));
  if (lightboxNext) lightboxNext.addEventListener('click', () => stepGallery(1));

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (lightbox && !lightbox.hidden) {
        closeLightbox();
      } else if (mobileDrawer && !mobileDrawer.hidden) {
        setMobileMenuOpen(false);
        if (mobileToggle) mobileToggle.focus();
      }
    } else if (lightbox && !lightbox.hidden && lightboxMode === 'gallery') {
      if (e.key === 'ArrowLeft') stepGallery(-1);
      if (e.key === 'ArrowRight') stepGallery(1);
    }
  });

  // Footer dynamic copyright year
  if (currentYearEl) {
    currentYearEl.textContent = String(new Date().getFullYear());
  }

  // Initial menu render
  renderMenu();
})();
