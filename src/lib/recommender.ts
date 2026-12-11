import { BST } from './bst';
import type { Movie, RatedMovieInput, ScoredMovie } from '../types';

export type GenreProfile = Map<number, number>;

export interface RecommenderStats {
  globalMean: number;
  currentYear?: number;
  bayesianM?: number;
}

export interface RecommendOptions {
  limit?: number;
  globalMean?: number;
  currentYear?: number;
  rng?: () => number;
}

export interface RecommendResult {
  coldStart: boolean;
  items: ScoredMovie[];
  tree: BST<ScoredMovie> | null;
  profile: GenreProfile;
  globalMean: number;
  treeHeight: number;
  treeSize: number;
}

export const KEY_SCALE = 1_000_000;
export const COLD_START_MIN_RATINGS = 3;

export function buildProfile(ratedMovies: RatedMovieInput[]): GenreProfile {
  const sums = new Map<number, number>();
  const counts = new Map<number, number>();

  for (const item of ratedMovies) {
    const normalized = (item.rating - 3) / 2;
    for (const genreId of item.genreIds) {
      sums.set(genreId, (sums.get(genreId) ?? 0) + normalized);
      counts.set(genreId, (counts.get(genreId) ?? 0) + 1);
    }
  }

  const profile: GenreProfile = new Map();
  for (const [genreId, total] of sums.entries()) {
    const count = counts.get(genreId) ?? 1;
    const weight = Math.max(-1, Math.min(1, total / count));
    profile.set(genreId, weight);
  }

  return profile;
}

export function computeMovieKey(score: number, movieId: number): number {
  return Math.round(score * KEY_SCALE) * KEY_SCALE + movieId;
}

export function scoreMovie(
  movie: Movie,
  profile: GenreProfile,
  stats: RecommenderStats
): ScoredMovie {
  const currentYear = stats.currentYear ?? new Date().getFullYear();
  const m = stats.bayesianM ?? 5;
  const C = stats.globalMean;

  let affinity = 0.5;
  const knownWeights: number[] = [];
  for (const genreId of movie.genreIds) {
    if (profile.has(genreId)) {
      knownWeights.push(profile.get(genreId)!);
    }
  }

  if (knownWeights.length > 0) {
    const avgWeight =
      knownWeights.reduce((acc, value) => acc + value, 0) / knownWeights.length;
    affinity = (avgWeight + 1) / 2;
  }

  const v = Math.max(0, movie.vote_count);
  const R = Math.max(0, Math.min(10, movie.vote_avg));
  const bayesian = (v / (v + m)) * R + (m / (v + m)) * C;
  const quality = Math.max(0, Math.min(1, bayesian / 10));

  const age = Math.max(0, currentYear - movie.release_year);
  const recency = Math.max(0, Math.min(1, 1 - age / 50));

  const rawScore = Math.max(
    0,
    Math.min(1, 0.6 * affinity + 0.3 * quality + 0.1 * recency)
  );
  const score = Math.round(rawScore * KEY_SCALE) / KEY_SCALE;
  const matchPercent = Math.round(score * 1000) / 10;
  const key = computeMovieKey(score, movie.id);

  return {
    movie,
    score,
    matchPercent,
    affinity,
    quality,
    recency,
    key,
  };
}

function shuffleInPlace<T>(items: T[], rng: () => number): T[] {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}

export function recommend(
  candidates: Movie[],
  ratedMovies: RatedMovieInput[],
  options: RecommendOptions = {}
): RecommendResult {
  const limit = options.limit ?? 36;
  const currentYear = options.currentYear ?? new Date().getFullYear();
  const rng = options.rng ?? Math.random;

  const ratedIds = new Set(ratedMovies.map((item) => item.movie_id));
  const unratedCandidates = candidates.filter((movie) => !ratedIds.has(movie.id));

  const computedMean =
    options.globalMean ??
    (unratedCandidates.length > 0
      ? unratedCandidates.reduce((acc, m) => acc + m.vote_avg, 0) /
        unratedCandidates.length
      : 7.5);

  const profile = buildProfile(ratedMovies);

  if (ratedMovies.length < COLD_START_MIN_RATINGS) {
    const popularSorted = [...unratedCandidates]
      .sort((a, b) => b.popularity - a.popularity || b.vote_avg - a.vote_avg)
      .slice(0, limit)
      .map((movie) =>
        scoreMovie(movie, profile, { globalMean: computedMean, currentYear })
      );

    return {
      coldStart: true,
      items: popularSorted,
      tree: null,
      profile,
      globalMean: computedMean,
      treeHeight: 0,
      treeSize: 0,
    };
  }

  const shuffled = shuffleInPlace([...unratedCandidates], rng);
  const tree = new BST<ScoredMovie>();

  for (const movie of shuffled) {
    const scored = scoreMovie(movie, profile, {
      globalMean: computedMean,
      currentYear,
    });
    tree.insert(scored.key, scored);
  }

  const items = tree.reverseInOrder(limit);

  return {
    coldStart: false,
    items,
    tree,
    profile,
    globalMean: computedMean,
    treeHeight: tree.height(),
    treeSize: tree.size(),
  };
}

export function filterByMatch(
  tree: BST<ScoredMovie> | null,
  minPercent: number,
  maxPercent: number
): ScoredMovie[] {
  if (!tree || minPercent > maxPercent) {
    return [];
  }

  const clampedMin = Math.max(0, Math.min(100, minPercent));
  const clampedMax = Math.max(0, Math.min(100, maxPercent));

  const minKey = Math.floor((clampedMin / 100) * KEY_SCALE) * KEY_SCALE;
  const maxKey =
    Math.ceil((clampedMax / 100) * KEY_SCALE) * KEY_SCALE + (KEY_SCALE - 1);

  return tree.rangeSearch(minKey, maxKey).reverse();
}
