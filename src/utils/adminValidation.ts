import type { AdminMoviePayload, PosterMotif } from '../types';

export const ALLOWED_MOTIFS: readonly PosterMotif[] = [
  'monolith',
  'accretion',
  'labyrinth',
  'staircase',
  'lighthouse',
  'eclipse',
  'crimson_corridor',
  'desert_horizon',
  'totem',
  'cathedral',
  'ocean_abyss',
  'metropolis',
  'cinema_eye',
  'pendulum',
  'alpine_facade',
  'bamboo_mist',
  'rose_shadow',
  'chessboard',
  'hourglass',
  'train_bridge',
  'mirror_portal',
  'volcano_ash',
  'venetian_arch',
  'orbit_station',
  'neon_rain',
  'violin_bow',
  'crown_obsidian',
  'island_fog',
  'prism_refraction',
  'theatre_curtain',
  'desert_dune',
  'snow_pine',
  'harbor_crane',
  'spiral_shell',
  'golden_ratio',
  'celestial_map',
] as const;

const ADMIN_USERNAME_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+$/;

export function normalizeAdminUsername(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toLowerCase();
}

export function isValidAdminUsername(raw: unknown): boolean {
  const normalized = normalizeAdminUsername(raw);
  return (
    normalized.length >= 3 &&
    normalized.length <= 120 &&
    ADMIN_USERNAME_RE.test(normalized)
  );
}

export function sanitizePosterPath(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/src/assets/')) {
    if (trimmed.includes('..') || /[\r\n]/.test(trimmed)) return null;
    return trimmed.slice(0, 400);
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString().slice(0, 400);
  } catch {
    return null;
  }
}

export interface ValidatedAdminMovie {
  title: string;
  director: string;
  release_year: number;
  runtime_min: number;
  country: string;
  overview: string;
  visual_note: string;
  poster_path: string | null;
  motif: PosterMotif;
  vote_avg: number;
  genreIds: number[];
}

export function validateAdminMoviePayload(
  input: unknown
): { ok: true; data: ValidatedAdminMovie } | { ok: false; error: string } {
  if (!input || typeof input !== 'object') {
    return { ok: false, error: 'Invalid film accession payload.' };
  }
  const body = input as Partial<AdminMoviePayload>;
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const director = typeof body.director === 'string' ? body.director.trim() : '';
  const country = typeof body.country === 'string' ? body.country.trim() : '';
  const overview = typeof body.overview === 'string' ? body.overview.trim() : '';
  const visualNote =
    typeof body.visual_note === 'string' && body.visual_note.trim()
      ? body.visual_note.trim().slice(0, 260)
      : 'Curated archival entry added via the Watchlistd Control Desk.';

  const releaseYear = Number(body.release_year);
  const runtimeMin = Number(body.runtime_min);
  const voteAvgRaw =
    body.vote_avg !== undefined && body.vote_avg !== null && String(body.vote_avg) !== ''
      ? Number(body.vote_avg)
      : 8.0;

  if (title.length < 1 || title.length > 200) {
    return { ok: false, error: 'Film title must be between 1 and 200 characters.' };
  }
  if (director.length < 2 || director.length > 140) {
    return { ok: false, error: 'Director name must be between 2 and 140 characters.' };
  }
  if (!Number.isInteger(releaseYear) || releaseYear < 1888 || releaseYear > 2030) {
    return { ok: false, error: 'Release year must be a valid year between 1888 and 2030.' };
  }
  if (!Number.isInteger(runtimeMin) || runtimeMin < 1 || runtimeMin > 999) {
    return { ok: false, error: 'Runtime must be between 1 and 999 minutes.' };
  }
  if (country.length < 2 || country.length > 100) {
    return { ok: false, error: 'Country must be between 2 and 100 characters.' };
  }
  if (overview.length < 10 || overview.length > 2000) {
    return { ok: false, error: 'Synopsis must be between 10 and 2,000 characters.' };
  }
  if (!Number.isFinite(voteAvgRaw) || voteAvgRaw < 1 || voteAvgRaw > 10) {
    return { ok: false, error: 'Archive score must be between 1.0 and 10.0.' };
  }

  const genreIds = Array.isArray(body.genreIds)
    ? Array.from(
        new Set(
          body.genreIds
            .map((id) => Number(id))
            .filter((id) => Number.isInteger(id) && id > 0)
        )
      )
    : [];

  if (genreIds.length === 0) {
    return { ok: false, error: 'Select at least one genre for the film accession.' };
  }

  const rawPoster = body.poster_path;
  let posterPath: string | null = null;
  if (typeof rawPoster === 'string' && rawPoster.trim().length > 0) {
    posterPath = sanitizePosterPath(rawPoster);
    if (!posterPath) {
      return {
        ok: false,
        error: 'Poster URL must use https://, http://, or a local /src/assets/ path.',
      };
    }
  }

  const motifCandidate = body.motif as PosterMotif | undefined;
  const motif: PosterMotif =
    motifCandidate && ALLOWED_MOTIFS.includes(motifCandidate)
      ? motifCandidate
      : 'monolith';

  return {
    ok: true,
    data: {
      title,
      director,
      release_year: releaseYear,
      runtime_min: runtimeMin,
      country,
      overview,
      visual_note: visualNote,
      poster_path: posterPath,
      motif,
      vote_avg: Math.round(voteAvgRaw * 10) / 10,
      genreIds,
    },
  };
}
