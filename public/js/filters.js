/**
 * Pure Vanilla JavaScript Director Combobox & Catalogue Filter Helpers
 */

export function filterDirectors(directors = [], query = '') {
  const needle = String(query || '').trim().toLowerCase();
  const sorted = [...directors].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
  );
  if (!needle) return sorted;
  return sorted.filter((item) => item.name.toLowerCase().includes(needle));
}

export function groupDirectorsAlphabetically(directors = []) {
  const groups = new Map();
  for (const item of directors) {
    const first = (item.name || '#').trim().charAt(0).toUpperCase();
    const key = /^[A-Z]$/.test(first) ? first : '#';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  return Array.from(groups.entries()).sort((a, b) => a[0].localeCompare(b[0]));
}

export function buildMoviesQuery(filters = {}) {
  const params = new URLSearchParams();
  if (filters.q && String(filters.q).trim()) {
    params.set('q', String(filters.q).trim());
  }
  if (filters.director && String(filters.director).trim()) {
    params.set('director', String(filters.director).trim());
  }
  if (filters.genre) {
    params.set('genre', String(filters.genre));
  }
  if (filters.decade) {
    params.set('decade', String(filters.decade));
  }
  if (filters.sort) {
    params.set('sort', String(filters.sort));
  }
  if (filters.page && Number(filters.page) > 1) {
    params.set('page', String(filters.page));
  }
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export const DECADE_OPTIONS = [
  { value: '', label: 'All Eras' },
  { value: '2020', label: '2020s' },
  { value: '2010', label: '2010s' },
  { value: '2000', label: '2000s' },
  { value: '1990', label: '1990s' },
  { value: '1980', label: '1980s' },
  { value: '1970', label: '1970s' },
  { value: '1960', label: '1960s' },
  { value: '1950', label: '1950s' },
  { value: '1940', label: '1940s' },
  { value: '1930', label: '1930s' },
  { value: '1920', label: '1920s' },
];
