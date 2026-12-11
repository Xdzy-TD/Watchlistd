import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { CATALOG_MOVIES, GENRES } from '../src/data/catalog';
import type { Genre, Movie, PosterMotif } from '../src/types';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'watchlistd.sqlite');

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (dbInstance) {
    return dbInstance;
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });
  const db = new DatabaseSync(DB_PATH);

  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      email_verified_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS movies (
      id INTEGER PRIMARY KEY,
      tmdb_id INTEGER NOT NULL UNIQUE,
      title TEXT NOT NULL,
      release_year INTEGER NOT NULL,
      overview TEXT NOT NULL,
      poster_path TEXT,
      director TEXT NOT NULL,
      runtime_min INTEGER NOT NULL,
      country TEXT NOT NULL,
      motif TEXT NOT NULL,
      palette_json TEXT NOT NULL,
      visual_note TEXT NOT NULL,
      popularity REAL NOT NULL,
      vote_avg REAL NOT NULL,
      vote_count INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS genres (
      id INTEGER PRIMARY KEY,
      tmdb_id INTEGER NOT NULL UNIQUE,
      name TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS movie_genres (
      movie_id INTEGER NOT NULL,
      genre_id INTEGER NOT NULL,
      PRIMARY KEY (movie_id, genre_id),
      FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE CASCADE,
      FOREIGN KEY (genre_id) REFERENCES genres(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ratings (
      user_id INTEGER NOT NULL,
      movie_id INTEGER NOT NULL,
      rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
      rated_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, movie_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS login_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL,
      ip TEXT NOT NULL,
      attempted_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at INTEGER NOT NULL,
      used_at INTEGER,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      csrf_token TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_movies_title ON movies(title);
    CREATE INDEX IF NOT EXISTS idx_movies_year ON movies(release_year);
    CREATE INDEX IF NOT EXISTS idx_movies_popularity ON movies(popularity);
    CREATE INDEX IF NOT EXISTS idx_ratings_movie_id ON ratings(movie_id);
    CREATE INDEX IF NOT EXISTS idx_login_attempts_lookup ON login_attempts(email, ip, attempted_at);
  `);

  seedCatalog(db);
  cleanupSecurityTables(db);

  dbInstance = db;
  return db;
}

function seedCatalog(db: DatabaseSync): void {
  const upsertGenre = db.prepare(`
    INSERT INTO genres (id, tmdb_id, name)
    VALUES (?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET tmdb_id = excluded.tmdb_id, name = excluded.name
  `);

  const upsertMovie = db.prepare(`
    INSERT INTO movies (
      id, tmdb_id, title, release_year, overview, poster_path,
      director, runtime_min, country, motif, palette_json, visual_note,
      popularity, vote_avg, vote_count
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      tmdb_id = excluded.tmdb_id,
      title = excluded.title,
      release_year = excluded.release_year,
      overview = excluded.overview,
      poster_path = excluded.poster_path,
      director = excluded.director,
      runtime_min = excluded.runtime_min,
      country = excluded.country,
      motif = excluded.motif,
      palette_json = excluded.palette_json,
      visual_note = excluded.visual_note,
      popularity = excluded.popularity,
      vote_avg = excluded.vote_avg,
      vote_count = excluded.vote_count
  `);

  const insertMovieGenre = db.prepare(`
    INSERT OR IGNORE INTO movie_genres (movie_id, genre_id) VALUES (?, ?)
  `);

  db.exec('BEGIN');
  try {
    for (const genre of GENRES) {
      upsertGenre.run(genre.id, genre.tmdb_id, genre.name);
    }

    for (const movie of CATALOG_MOVIES) {
      upsertMovie.run(
        movie.id,
        movie.tmdb_id,
        movie.title,
        movie.release_year,
        movie.overview,
        movie.poster_path,
        movie.director,
        movie.runtime_min,
        movie.country,
        movie.motif,
        JSON.stringify(movie.palette),
        movie.visual_note,
        movie.popularity,
        movie.vote_avg,
        movie.vote_count
      );

      for (const genreId of movie.genreIds) {
        insertMovieGenre.run(movie.id, genreId);
      }
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function cleanupSecurityTables(db: DatabaseSync): void {
  const now = Date.now();
  const oneDayAgo = now - 24 * 60 * 60 * 1000;
  db.prepare('DELETE FROM login_attempts WHERE attempted_at < ?').run(oneDayAgo);
  db.prepare('DELETE FROM password_resets WHERE expires_at < ? OR used_at IS NOT NULL').run(now);
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now);
}

interface RawMovieRow {
  id: number;
  tmdb_id: number;
  title: string;
  release_year: number;
  overview: string;
  poster_path: string | null;
  director: string;
  runtime_min: number;
  country: string;
  motif: string;
  palette_json: string;
  visual_note: string;
  popularity: number;
  vote_avg: number;
  vote_count: number;
  user_rating?: number | null;
}

export function hydrateMovies(
  db: DatabaseSync,
  rows: RawMovieRow[],
  userId?: number | null
): Movie[] {
  if (rows.length === 0) {
    return [];
  }

  const allGenres = db
    .prepare('SELECT id, tmdb_id, name FROM genres ORDER BY name ASC')
    .all() as unknown as Genre[];
  const genreMap = new Map<number, Genre>(allGenres.map((g) => [g.id, g]));

  const ids = rows.map((r) => r.id);
  const placeholders = ids.map(() => '?').join(',');

  const genreLinks = db
    .prepare(
      `SELECT movie_id, genre_id FROM movie_genres WHERE movie_id IN (${placeholders})`
    )
    .all(...ids) as Array<{ movie_id: number; genre_id: number }>;

  const genresByMovie = new Map<number, Genre[]>();
  for (const link of genreLinks) {
    const genre = genreMap.get(link.genre_id);
    if (!genre) continue;
    const list = genresByMovie.get(link.movie_id) ?? [];
    list.push(genre);
    genresByMovie.set(link.movie_id, list);
  }

  const userRatingsMap = new Map<number, number>();
  if (userId) {
    const ratingsRows = db
      .prepare(
        `SELECT movie_id, rating FROM ratings WHERE user_id = ? AND movie_id IN (${placeholders})`
      )
      .all(userId, ...ids) as Array<{ movie_id: number; rating: number }>;
    for (const r of ratingsRows) {
      userRatingsMap.set(r.movie_id, r.rating);
    }
  }

  return rows.map((row) => {
    const genres = genresByMovie.get(row.id) ?? [];
    let palette: [string, string, string] = ['#0F1012', '#26282E', '#C5A572'];
    try {
      const parsed = JSON.parse(row.palette_json);
      if (Array.isArray(parsed) && parsed.length === 3) {
        palette = parsed as [string, string, string];
      }
    } catch {
      // keep default archival palette
    }

    return {
      id: row.id,
      tmdb_id: row.tmdb_id,
      title: row.title,
      release_year: row.release_year,
      overview: row.overview,
      poster_path: row.poster_path,
      director: row.director,
      runtime_min: row.runtime_min,
      country: row.country,
      motif: row.motif as PosterMotif,
      palette,
      visual_note: row.visual_note,
      popularity: row.popularity,
      vote_avg: row.vote_avg,
      vote_count: row.vote_count,
      genres,
      genreIds: genres.map((g) => g.id),
      user_rating: userRatingsMap.get(row.id) ?? row.user_rating ?? null,
    };
  });
}
