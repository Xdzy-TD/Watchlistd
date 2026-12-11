import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG_MOVIES, GENRES } from '../data/catalog';
import {
  buildProfile,
  filterByMatch,
  recommend,
  scoreMovie,
} from './recommender';

test('curated catalog contains over 200 unique films with valid genres and palettes', () => {
  assert.ok(
    CATALOG_MOVIES.length >= 200,
    `Expected >= 200 films, got ${CATALOG_MOVIES.length}`
  );
  const tmdbIds = new Set(CATALOG_MOVIES.map((m) => m.tmdb_id));
  assert.equal(tmdbIds.size, CATALOG_MOVIES.length, 'All tmdb_id values must be unique');
  const titles = new Set(CATALOG_MOVIES.map((m) => `${m.title}-${m.release_year}`));
  assert.equal(titles.size, CATALOG_MOVIES.length, 'All title-year pairs must be unique');
  assert.equal(GENRES.length, 14);
  for (const movie of CATALOG_MOVIES) {
    assert.ok(movie.genres.length >= 1, `Movie ${movie.title} has no genres`);
    assert.equal(movie.palette.length, 3);
    assert.ok(movie.visual_note.length > 10);
  }
});

test('buildProfile computes normalized genre weights in [-1, +1]', () => {
  const profile = buildProfile([
    { movie_id: 1, rating: 5, genreIds: [2, 5] },
    { movie_id: 2, rating: 1, genreIds: [11] },
    { movie_id: 3, rating: 4, genreIds: [2] },
  ]);

  assert.equal(profile.get(2), 0.75);
  assert.equal(profile.get(5), 1);
  assert.equal(profile.get(11), -1);
});

test('cold start activates with fewer than 3 ratings and returns popular films', () => {
  const result = recommend(
    CATALOG_MOVIES,
    [
      { movie_id: 1, rating: 5, genreIds: [2] },
      { movie_id: 2, rating: 5, genreIds: [1] },
    ],
    { limit: 12, currentYear: 2026 }
  );

  assert.equal(result.coldStart, true);
  assert.equal(result.tree, null);
  assert.equal(result.items.length, 12);
  assert.ok(result.items.every((item) => item.movie.id !== 1 && item.movie.id !== 2));
  assert.ok(result.items[0].movie.popularity >= result.items[1].movie.popularity);
});

test('personalized BST recommendation ranks preferred genres higher and excludes rated films', () => {
  const sciFiFilms = CATALOG_MOVIES.filter((m) => m.genreIds.includes(2)).slice(0, 3);
  const rated = sciFiFilms.map((m) => ({
    movie_id: m.id,
    rating: 5,
    genreIds: m.genreIds,
  }));

  const result = recommend(CATALOG_MOVIES, rated, {
    limit: 20,
    currentYear: 2026,
    rng: () => 0.42,
  });

  assert.equal(result.coldStart, false);
  assert.ok(result.tree !== null);
  assert.equal(result.treeSize, CATALOG_MOVIES.length - 3);
  assert.equal(result.items.length, 20);

  const ratedSet = new Set(rated.map((r) => r.movie_id));
  for (const item of result.items) {
    assert.equal(ratedSet.has(item.movie.id), false);
  }

  for (let i = 1; i < result.items.length; i += 1) {
    assert.ok(result.items[i - 1].score >= result.items[i].score);
  }

  const topGenres = result.items[0].movie.genreIds;
  assert.ok(topGenres.includes(2), 'Top recommendation should match preferred Science Fiction genre');
});

test('filterByMatch queries BST range accurately in descending match order', () => {
  const rated = CATALOG_MOVIES.slice(0, 5).map((m) => ({
    movie_id: m.id,
    rating: m.genreIds.includes(1) ? 5 : 2,
    genreIds: m.genreIds,
  }));

  const result = recommend(CATALOG_MOVIES, rated, {
    limit: 50,
    currentYear: 2026,
    rng: () => 0.37,
  });

  const filtered = filterByMatch(result.tree, 70, 90);
  assert.ok(filtered.length > 0);
  for (const item of filtered) {
    assert.ok(
      item.matchPercent >= 70 && item.matchPercent <= 90,
      `Expected matchPercent in [70, 90], got ${item.matchPercent}`
    );
  }
  for (let i = 1; i < filtered.length; i += 1) {
    assert.ok(filtered[i - 1].score >= filtered[i].score);
  }
});

test('scoreMovie falls back to 0.5 affinity when candidate genres are unseen', () => {
  const profile = buildProfile([{ movie_id: 1, rating: 5, genreIds: [14] }]);
  const dramaFilm = CATALOG_MOVIES.find(
    (m) => m.genreIds.length === 1 && m.genreIds[0] === 1
  )!;
  const scored = scoreMovie(dramaFilm, profile, {
    globalMean: 8.0,
    currentYear: 2026,
  });
  assert.equal(scored.affinity, 0.5);
  assert.ok(scored.matchPercent > 0 && scored.matchPercent <= 100);
});
