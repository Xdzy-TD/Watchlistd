/**
 * Minimalist Claymorphism Cinema Poster Renderer (Pure Vanilla JS)
 * Pairs bespoke Nano Banana sculpted clay cinema posters with cohesive
 * 3-tone matte clay geometric SVG art (zero innerHTML).
 */
import { el, resolveAssetUrl } from './dom.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

// Bespoke Nano Banana minimalist clay cinema posters
const CLAY_POSTER_ASSETS = {
  noir: '/assets/images/clay_poster_noir_1797017347080.jpg',
  cosmos: '/assets/images/clay_poster_cosmos_1797017347146.jpg',
  drama: '/assets/images/clay_poster_drama_1797017348346.jpg',
  romance: '/assets/images/clay_poster_romance_1797017349203.jpg',
};

// Map unique flagship films to distinct bespoke Nano Banana clay dioramas (zero adjacent repeats)
const SIGNATURE_CLAY_TITLES = {
  'the godfather': CLAY_POSTER_ASSETS.noir,
  '2001: a space odyssey': CLAY_POSTER_ASSETS.cosmos,
  'the shawshank redemption': CLAY_POSTER_ASSETS.drama,
  'in the mood for love': CLAY_POSTER_ASSETS.romance,
};

const LEGACY_TO_CLAY_MAP = {
  'poster_chiaroscuro_rose_1796751757752.jpg': CLAY_POSTER_ASSETS.noir,
  'poster_monolith_cosmos_1796751751990.jpg': CLAY_POSTER_ASSETS.cosmos,
  'poster_amber_monolith_1796751752525.jpg': CLAY_POSTER_ASSETS.cosmos,
  'poster_mist_sanctuary_1796751755904.jpg': CLAY_POSTER_ASSETS.drama,
  'poster_crimson_rain_1796751750761.jpg': CLAY_POSTER_ASSETS.romance,
};

// Restrained 3-tone Minimalist Matte Clay Cinema palettes (Alabaster, Warm Stone, Velvet Charcoal)
const CLAY_PALETTES = [
  {
    bgTop: '#f3efe7',
    bgBottom: '#dfd8cc',
    shapeMain: '#2b2825',
    shapeSoft: '#d2cabd',
    accent: '#a87d3e',
    titleColor: '#1f1d1b',
    subColor: '#666058',
  },
  {
    bgTop: '#2c2a28',
    bgBottom: '#1c1a18',
    shapeMain: '#ede8df',
    shapeSoft: '#3d3a36',
    accent: '#cfa463',
    titleColor: '#f5f2eb',
    subColor: '#b5aea3',
  },
  {
    bgTop: '#e7e1d6',
    bgBottom: '#d4ccc0',
    shapeMain: '#242220',
    shapeSoft: '#f6f3ed',
    accent: '#9d7438',
    titleColor: '#1f1d1b',
    subColor: '#5c564f',
  },
];

function svgEl(tag, attrs = {}, children = []) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, val] of Object.entries(attrs || {})) {
    if (val === null || val === undefined) continue;
    node.setAttribute(key, String(val));
  }
  for (const child of Array.isArray(children) ? children : [children]) {
    if (child instanceof Node) node.appendChild(child);
    else if (typeof child === 'string' || typeof child === 'number') {
      node.appendChild(document.createTextNode(String(child)));
    }
  }
  return node;
}

function buildClayMotif(motif, main, soft, accent, seed) {
  const s = Number(seed) || 17;
  const shiftX = ((s % 5) - 2) * 3;

  switch (motif) {
    case 'monolith':
    case 'metropolis':
      return svgEl('g', {}, [
        svgEl('circle', { cx: 150 + shiftX, cy: 132, r: 44, fill: soft }),
        svgEl('rect', { x: 124, y: 122, width: 52, height: 162, rx: 14, fill: main }),
        svgEl('circle', { cx: 150, cy: 108, r: 10, fill: accent }),
      ]);
    case 'accretion':
    case 'eclipse':
    case 'orbit_station':
      return svgEl('g', {}, [
        svgEl('ellipse', { cx: 150, cy: 184, rx: 98, ry: 24, fill: 'none', stroke: accent, 'stroke-width': '5', opacity: '0.85' }),
        svgEl('circle', { cx: 150, cy: 184, r: 52, fill: main }),
        svgEl('circle', { cx: 166, cy: 170, r: 16, fill: soft, opacity: '0.35' }),
      ]);
    case 'cathedral':
    case 'venetian_arch':
    case 'crimson_corridor':
      return svgEl('g', {}, [
        svgEl('path', { d: 'M 74 294 L 74 176 A 76 76 0 0 1 226 176 L 226 294 Z', fill: soft }),
        svgEl('path', { d: 'M 108 294 L 108 188 A 42 42 0 0 1 192 188 L 192 294 Z', fill: main }),
        svgEl('circle', { cx: 150, cy: 140, r: 11, fill: accent }),
      ]);
    case 'desert_horizon':
    case 'desert_dune':
    case 'island_fog':
    case 'ocean_abyss':
      return svgEl('g', {}, [
        svgEl('circle', { cx: 156 + shiftX, cy: 130, r: 34, fill: accent }),
        svgEl('path', { d: 'M 24 238 Q 100 194 172 224 T 276 218 L 276 296 L 24 296 Z', fill: soft }),
        svgEl('path', { d: 'M 24 264 Q 112 230 198 258 T 276 248 L 276 296 L 24 296 Z', fill: main }),
      ]);
    case 'cinema_eye':
    case 'spiral_shell':
    case 'rose_shadow':
      return svgEl('g', {}, [
        svgEl('circle', { cx: 150, cy: 184, r: 76, fill: soft }),
        svgEl('circle', { cx: 150, cy: 184, r: 46, fill: main }),
        svgEl('circle', { cx: 150, cy: 184, r: 14, fill: accent }),
      ]);
    case 'staircase':
    case 'labyrinth':
    case 'golden_ratio':
      return svgEl('g', {}, [
        svgEl('rect', { x: 64, y: 110, width: 172, height: 172, rx: 28, fill: soft }),
        svgEl('rect', { x: 96, y: 142, width: 108, height: 108, rx: 22, fill: main }),
        svgEl('circle', { cx: 150, cy: 196, r: 16, fill: accent }),
      ]);
    case 'hourglass':
    case 'prism_refraction':
    case 'volcano_ash':
      return svgEl('g', {}, [
        svgEl('polygon', { points: '150,98 76,274 224,274', fill: main }),
        svgEl('circle', { cx: 150, cy: 154, r: 22, fill: soft }),
        svgEl('circle', { cx: 150, cy: 234, r: 12, fill: accent }),
      ]);
    case 'crown_obsidian':
    case 'lighthouse':
    case 'alpine_facade':
      return svgEl('g', {}, [
        svgEl('rect', { x: 84, y: 150, width: 132, height: 134, rx: 24, fill: soft }),
        svgEl('rect', { x: 118, y: 106, width: 64, height: 178, rx: 20, fill: main }),
        svgEl('circle', { cx: 150, cy: 142, r: 14, fill: accent }),
      ]);
    default:
      return svgEl('g', {}, [
        svgEl('rect', { x: 76, y: 108, width: 148, height: 168, rx: 32, fill: soft }),
        svgEl('circle', { cx: 150, cy: 180, r: 44, fill: main }),
        svgEl('circle', { cx: 150, cy: 180, r: 13, fill: accent }),
      ]);
  }
}

function buildSvgPoster(movie, size) {
  const idNum = Math.abs(Number(movie.id) || 1);
  const pal = CLAY_PALETTES[idNum % CLAY_PALETTES.length];
  const uid = `${movie.id}-${size}-${Math.floor(Math.random() * 10000)}`;
  const gradId = `clay-bg-${uid}`;
  const shadowId = `clay-sh-${uid}`;
  const titleText = movie.title.length > 26 ? `${movie.title.slice(0, 25)}…` : movie.title;
  const dirText = movie.director.length > 30 ? `${movie.director.slice(0, 29)}…` : movie.director;

  return svgEl('svg', { viewBox: '0 0 300 450', preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true' }, [
    svgEl('defs', {}, [
      svgEl('linearGradient', { id: gradId, x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, [
        svgEl('stop', { offset: '0%', 'stop-color': pal.bgTop }),
        svgEl('stop', { offset: '100%', 'stop-color': pal.bgBottom }),
      ]),
      svgEl('filter', { id: shadowId, x: '-20%', y: '-20%', width: '140%', height: '140%' }, [
        svgEl('feDropShadow', { dx: '0', dy: '10', stdDeviation: '10', 'flood-color': '#181614', 'flood-opacity': '0.18' }),
      ]),
    ]),
    svgEl('rect', { width: 300, height: 450, fill: `url(#${gradId})` }),
    svgEl('text', {
      x: 266,
      y: 40,
      'text-anchor': 'end',
      fill: pal.subColor,
      'font-size': '10.5',
      'font-family': 'IBM Plex Mono, monospace',
      'letter-spacing': '1.6',
      opacity: '0.82',
    }, String(movie.release_year || '')),
    svgEl('g', { filter: `url(#${shadowId})` }, [
      buildClayMotif(movie.motif, pal.shapeMain, pal.shapeSoft, pal.accent, movie.tmdb_id || movie.id),
    ]),
    svgEl('text', {
      x: 28,
      y: 382,
      fill: pal.titleColor,
      'font-size': movie.title.length > 22 ? '16.5' : '19.5',
      'font-family': 'Cormorant Garamond, Georgia, serif',
      'font-weight': '600',
    }, titleText),
    svgEl('text', {
      x: 28,
      y: 406,
      fill: pal.subColor,
      'font-size': '10.5',
      'font-family': 'Plus Jakarta Sans, sans-serif',
      'font-weight': '500',
    }, dirText),
  ]);
}

function resolveClayPosterImage(movie) {
  const raw = String(movie.poster_path || '').trim();
  if (raw) {
    // Upgrade legacy non-clay stock assets into our bespoke Nano Banana clay artworks
    for (const [legacyFile, clayPath] of Object.entries(LEGACY_TO_CLAY_MAP)) {
      if (raw.includes(legacyFile)) return clayPath;
    }
    return resolveAssetUrl(raw);
  }
  const titleKey = String(movie.title || '').trim().toLowerCase();
  return SIGNATURE_CLAY_TITLES[titleKey] || '';
}

export function createFilmPosterElement(movie, size = 'card') {
  const frame = el('div', {
    className: 'poster-frame',
    role: 'img',
    'aria-label': `${movie.title} (${movie.release_year})`,
  });

  const media = el('div', { className: 'poster-media' });
  const imgSrc = resolveClayPosterImage(movie);
  if (imgSrc) {
    const img = el('img', {
      src: imgSrc,
      alt: `${movie.title} (${movie.release_year})`,
      loading: size === 'detail' ? 'eager' : 'lazy',
      referrerpolicy: 'no-referrer',
    });
    img.addEventListener('error', () => {
      media.replaceChildren(buildSvgPoster(movie, size));
    });
    media.appendChild(img);
  } else {
    media.appendChild(buildSvgPoster(movie, size));
  }

  frame.appendChild(media);
  return frame;
}
