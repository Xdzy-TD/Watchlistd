/**
 * watchlistd — Pure Vanilla JS Application Entry Point & Hash Router
 * (Admin console has been decoupled into its own separate standalone web app.)
 */
import { api } from './api.js';
import { clear, el } from './dom.js';
import { initFirebaseAuth } from './firebase-auth.js';
import { CINEMA_REFLECTIONS } from './quotes.js';
import { setAuthSession, setConciergeOpen, setTheme, state, subscribe, toggleTheme } from './state.js';
import { mountArchiveView } from './views/archive.js';
import { mountAuthView } from './views/auth.js';
import { mountCatalogueView } from './views/catalogue.js';
import { initConciergeDrawer } from './views/concierge.js';
import { mountDetailView } from './views/detail.js';
import { mountRatingsView } from './views/ratings.js';
import { mountRecommendationsView } from './views/recommendations.js';
import { mountReviewsView } from './views/reviews.js';

let unmountCurrentView = null;
let footerQuoteIdx = 0;

function getCurrentRoute() {
  const hash = window.location.hash || '#/';
  if (hash === '#' || hash === '') return '#/';
  return hash;
}

export function navigate(nextHash) {
  const normalized = nextHash.startsWith('#') ? nextHash : `#${nextHash}`;
  state.mobileMenuOpen = false;
  if (window.location.hash === normalized) {
    renderRoute();
  } else {
    window.location.hash = normalized;
  }
}

function createThemeIcon(isDark) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', '15');
  svg.setAttribute('height', '15');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  if (isDark) {
    const circle = document.createElementNS(ns, 'circle');
    circle.setAttribute('cx', '12');
    circle.setAttribute('cy', '12');
    circle.setAttribute('r', '4');
    svg.appendChild(circle);
    for (const [x1, y1, x2, y2] of [
      ['12', '2', '12', '4'], ['12', '20', '12', '22'],
      ['4.93', '4.93', '6.34', '6.34'], ['17.66', '17.66', '19.07', '19.07'],
      ['2', '12', '4', '12'], ['20', '12', '22', '12'],
      ['6.34', '17.66', '4.93', '19.07'], ['19.07', '4.93', '17.66', '6.34'],
    ]) {
      const line = document.createElementNS(ns, 'line');
      line.setAttribute('x1', x1);
      line.setAttribute('y1', y1);
      line.setAttribute('x2', x2);
      line.setAttribute('y2', y2);
      svg.appendChild(line);
    }
  } else {
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', 'M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z');
    svg.appendChild(path);
  }
  return svg;
}

function renderFooterQuote() {
  const slot = document.getElementById('footer-quote');
  if (!slot || CINEMA_REFLECTIONS.length === 0) return;
  const item = CINEMA_REFLECTIONS[footerQuoteIdx % CINEMA_REFLECTIONS.length];
  footerQuoteIdx = (footerQuoteIdx + 1) % CINEMA_REFLECTIONS.length;
  slot.textContent = `“${item.quote}” — ${item.attribution}`;
}

function renderHeader() {
  const header = document.getElementById('app-header');
  const mobileNav = document.getElementById('mobile-nav');
  if (!header || !mobileNav) return;

  const route = getCurrentRoute();
  const navItems = [
    { hash: '#/', label: 'Films', active: route === '#/' || route.startsWith('#/film/') },
    { hash: '#/archive', label: 'Archive', active: route.startsWith('#/archive') },
    { hash: '#/reviews', label: 'Reviews', active: route.startsWith('#/reviews') },
    { hash: '#/recommendations', label: 'For You', active: route.startsWith('#/recommendations') },
    { hash: '#/ratings', label: 'My Ratings', active: route.startsWith('#/ratings') },
  ];

  clear(header);
  const inner = el('div', { className: 'container topbar-inner' }, [
    // Zone 1: Minimalist Brand Wordmark
    el('a', {
      href: '#/',
      className: 'brand-link',
      onClick: (e) => {
        e.preventDefault();
        navigate('#/');
      },
    }, [
      el('span', { className: 'brand-wordmark', text: 'watchlistd' }),
    ]),

    // Zone 2: Center Navigation (5 clean links, no Admin)
    el('nav', { className: 'nav-center', 'aria-label': 'Primary navigation' }, navItems.map((item) =>
      el('a', {
        href: item.hash,
        className: `nav-link${item.active ? ' is-active' : ''}`,
        'aria-current': item.active ? 'page' : null,
        text: item.label,
        onClick: (e) => {
          e.preventDefault();
          navigate(item.hash);
        },
      })
    )),

    // Zone 3: Right Utility Controls
    el('div', { className: 'nav-actions' }, [
      el('button', {
        type: 'button',
        className: 'icon-btn icon-btn--accent',
        'aria-label': 'Open Cinema Concierge',
        onClick: () => setConciergeOpen(true),
      }, [
        el('span', { 'aria-hidden': 'true', text: '✦' }),
        el('span', { className: 'icon-btn-label', text: 'Concierge' }),
      ]),
      el('button', {
        type: 'button',
        className: 'icon-btn icon-btn--square',
        'aria-label': state.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme',
        title: state.theme === 'dark' ? 'Light mode' : 'Dark mode',
        onClick: () => toggleTheme(),
      }, [createThemeIcon(state.theme === 'dark')]),
      el('button', {
        type: 'button',
        className: 'icon-btn',
        'aria-label': state.user ? `Account: ${state.user.display_name}` : 'Sign in or create account',
        text: state.user ? state.user.display_name.split(' ')[0] : 'Sign In',
        onClick: () => navigate('#/auth'),
      }),
      el('button', {
        type: 'button',
        className: 'icon-btn icon-btn--square mobile-menu-btn',
        'aria-label': 'Toggle navigation menu',
        'aria-expanded': String(state.mobileMenuOpen),
        text: state.mobileMenuOpen ? '×' : '☰',
        onClick: () => {
          state.mobileMenuOpen = !state.mobileMenuOpen;
          renderHeader();
        },
      }),
    ]),
  ]);
  header.appendChild(inner);

  // Mobile Nav Panel
  clear(mobileNav);
  mobileNav.classList.toggle('is-open', state.mobileMenuOpen);
  for (const item of navItems) {
    mobileNav.appendChild(
      el('a', {
        href: item.hash,
        className: `nav-link${item.active ? ' is-active' : ''}`,
        text: item.label,
        onClick: (e) => {
          e.preventDefault();
          navigate(item.hash);
        },
      })
    );
  }
}

function renderRoute() {
  const main = document.getElementById('app-main');
  if (!main) return;

  if (typeof unmountCurrentView === 'function') {
    unmountCurrentView();
    unmountCurrentView = null;
  }

  renderHeader();
  renderFooterQuote();
  const route = getCurrentRoute();

  if (route.startsWith('#/film/')) {
    const id = Number(route.slice('#/film/'.length));
    unmountCurrentView = mountDetailView(main, id, navigate) || null;
  } else if (route.startsWith('#/archive')) {
    unmountCurrentView = mountArchiveView(main, navigate) || null;
  } else if (route.startsWith('#/reviews')) {
    unmountCurrentView = mountReviewsView(main, navigate) || null;
  } else if (route.startsWith('#/recommendations')) {
    unmountCurrentView = mountRecommendationsView(main, navigate) || null;
  } else if (route.startsWith('#/ratings')) {
    unmountCurrentView = mountRatingsView(main, navigate) || null;
  } else if (route.startsWith('#/auth')) {
    unmountCurrentView = mountAuthView(main, navigate) || null;
  } else {
    unmountCurrentView = mountCatalogueView(main, navigate) || null;
  }

  window.scrollTo({ top: 0 });
}

async function bootstrap() {
  setTheme(state.theme);
  initConciergeDrawer();

  subscribe((topic) => {
    if (topic === 'theme' || topic === 'auth') {
      renderHeader();
    }
  });

  window.addEventListener('hashchange', renderRoute);

  if (!window.location.hash && window.location.pathname && window.location.pathname !== '/') {
    const p = window.location.pathname.replace(/^\/+/, '');
    if (['archive', 'reviews', 'recommendations', 'ratings', 'auth'].includes(p) || p.startsWith('film/')) {
      window.history.replaceState(null, '', `/#/${p}`);
    }
  }

  try {
    await initFirebaseAuth(async (fbUser) => {
      if (fbUser) {
        try {
          const session = await api.getMe();
          if (session?.user) {
            setAuthSession({ user: session.user, csrfToken: session.csrfToken });
          }
        } catch {
          // ignore transient sync error
        }
      }
    });
    const session = await api.getMe();
    if (session?.user) {
      setAuthSession({ user: session.user, csrfToken: session.csrfToken });
    }
  } catch {
    // Guest session fallback
  }

  renderRoute();
}

bootstrap();
