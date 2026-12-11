import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidAdminUsername,
  normalizeAdminUsername,
  sanitizePosterPath,
  validateAdminMoviePayload,
} from './adminValidation';

test('isValidAdminUsername accepts institutional local usernames and blocks malformed input', () => {
  assert.equal(isValidAdminUsername('admin@adtu'), true);
  assert.equal(isValidAdminUsername('  ADMIN@ADTU  '), true);
  assert.equal(normalizeAdminUsername('  ADMIN@ADTU '), 'admin@adtu');
  assert.equal(isValidAdminUsername('admin@example.edu.in'), true);
  assert.equal(isValidAdminUsername('not-an-email'), false);
  assert.equal(isValidAdminUsername(''), false);
});

test('sanitizePosterPath allows https and local asset paths while blocking unsafe schemes and traversal', () => {
  assert.equal(
    sanitizePosterPath('/src/assets/images/poster_test.jpg'),
    '/src/assets/images/poster_test.jpg'
  );
  assert.equal(
    sanitizePosterPath('https://image.tmdb.org/t/p/w500/example.jpg'),
    'https://image.tmdb.org/t/p/w500/example.jpg'
  );
  assert.equal(sanitizePosterPath('javascript:alert(1)'), null);
  assert.equal(sanitizePosterPath('data:image/svg+xml,<svg/>'), null);
  assert.equal(sanitizePosterPath('/src/assets/../../etc/passwd'), null);
});

test('validateAdminMoviePayload validates required fields and rejects invalid film inputs', () => {
  const valid = validateAdminMoviePayload({
    title: 'Pather Panchali',
    director: 'Satyajit Ray',
    release_year: 1955,
    runtime_min: 125,
    country: 'India',
    overview: 'A quiet chronicle of childhood, endurance, and longing in rural Bengal.',
    genreIds: [1],
    vote_avg: 8.6,
    poster_path: '',
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.title, 'Pather Panchali');
    assert.equal(valid.data.motif, 'monolith');
  }

  const badPoster = validateAdminMoviePayload({
    title: 'Test Film',
    director: 'Test Director',
    release_year: 2000,
    runtime_min: 100,
    country: 'India',
    overview: 'A long enough archival synopsis for validation testing.',
    genreIds: [1],
    poster_path: 'javascript:alert(1)',
  });
  assert.equal(badPoster.ok, false);

  const missingGenres = validateAdminMoviePayload({
    title: 'Test Film',
    director: 'Test Director',
    release_year: 2000,
    runtime_min: 100,
    country: 'India',
    overview: 'A long enough archival synopsis for validation testing.',
    genreIds: [],
  });
  assert.equal(missingGenres.ok, false);
});
