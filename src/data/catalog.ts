import type { Genre, Movie } from '../types';
import { CATALOG_BATCH_1, type CompactFilmTuple } from './catalogBatch1';
import { CATALOG_BATCH_2 } from './catalogBatch2';
import { CATALOG_BATCH_3 } from './catalogBatch3';
import { CATALOG_BATCH_4 } from './catalogBatch4';
import { CATALOG_BATCH_5 } from './catalogBatch5';

export const HERO_IMAGE_PATH =
  '/src/assets/images/hero_cinema_archive_1796751749998.jpg';

export const GENRES: Genre[] = [
  { id: 1, tmdb_id: 18, name: 'Drama' },
  { id: 2, tmdb_id: 878, name: 'Science Fiction' },
  { id: 3, tmdb_id: 53, name: 'Thriller' },
  { id: 4, tmdb_id: 80, name: 'Crime' },
  { id: 5, tmdb_id: 9648, name: 'Mystery' },
  { id: 6, tmdb_id: 36, name: 'History' },
  { id: 7, tmdb_id: 10749, name: 'Romance' },
  { id: 8, tmdb_id: 10752, name: 'War' },
  { id: 9, tmdb_id: 27, name: 'Horror' },
  { id: 10, tmdb_id: 16, name: 'Animation' },
  { id: 11, tmdb_id: 35, name: 'Comedy' },
  { id: 12, tmdb_id: 12, name: 'Adventure' },
  { id: 13, tmdb_id: 14, name: 'Fantasy' },
  { id: 14, tmdb_id: 99, name: 'Documentary' },
];

const GENRE_BY_ID = new Map<number, Genre>(GENRES.map((g) => [g.id, g]));

const ALL_RAW_TUPLES: CompactFilmTuple[] = [
  ...CATALOG_BATCH_1,
  ...CATALOG_BATCH_2,
  ...CATALOG_BATCH_3,
  ...CATALOG_BATCH_4,
  ...CATALOG_BATCH_5,
];

export const CATALOG_MOVIES: Movie[] = ALL_RAW_TUPLES.map((tuple, index) => {
  const [
    tmdb_id,
    title,
    release_year,
    director,
    runtime_min,
    country,
    genreIds,
    overview,
    vote_avg,
    vote_count,
    popularity,
    motif,
    palette,
    visual_note,
    poster_path,
  ] = tuple;

  const resolvedGenres = genreIds
    .map((gid) => GENRE_BY_ID.get(gid))
    .filter((g): g is Genre => Boolean(g));

  return {
    id: index + 1,
    tmdb_id,
    title,
    release_year,
    director,
    runtime_min,
    country,
    overview,
    poster_path: poster_path ?? null,
    motif,
    palette,
    visual_note,
    popularity,
    vote_avg,
    vote_count,
    genres: resolvedGenres,
    genreIds: resolvedGenres.map((g) => g.id),
  };
});
