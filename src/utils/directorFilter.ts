import type { DirectorSummary } from '../types';

export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function filterDirectors(
  directors: DirectorSummary[],
  query: string
): DirectorSummary[] {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) {
    return directors;
  }

  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
  return directors.filter((director) => {
    const normalizedName = normalizeSearchText(director.name);
    return tokens.every((token) => normalizedName.includes(token));
  });
}

export function buildDirectorCataloguePath(director: string): string {
  const trimmed = director.trim();
  if (!trimmed) {
    return '/';
  }
  const params = new URLSearchParams();
  params.set('director', trimmed);
  return `/?${params.toString()}#catalogue`;
}

export function parseDirectorFromSearch(search: string): string {
  const raw = search.startsWith('?') ? search.slice(1) : search;
  const params = new URLSearchParams(raw);
  return (params.get('director') ?? '').trim();
}
