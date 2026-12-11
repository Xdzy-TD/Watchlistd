import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectBasePathFromLocation,
  resolveAssetUrl,
  stripBasePath,
  withBasePath,
} from './basePath';
import {
  extractGroundingSources,
  sanitizeGroundingUri,
} from '../../server/gemini';

test('detectBasePathFromLocation identifies root vs XAMPP subfolder deployments', () => {
  assert.equal(detectBasePathFromLocation('/'), '');
  assert.equal(detectBasePathFromLocation('/recommendations'), '');
  assert.equal(detectBasePathFromLocation('/movie/42'), '');
  assert.equal(detectBasePathFromLocation('/watchlistd'), '/watchlistd');
  assert.equal(detectBasePathFromLocation('/watchlistd/'), '/watchlistd');
  assert.equal(
    detectBasePathFromLocation('/watchlistd/movie/42'),
    '/watchlistd'
  );
  assert.equal(
    detectBasePathFromLocation('/watchlistd/recommendations'),
    '/watchlistd'
  );
  assert.equal(
    detectBasePathFromLocation('/watchlistd/xampp-htdocs'),
    '/watchlistd/xampp-htdocs'
  );
  assert.equal(
    detectBasePathFromLocation('/watchlistd/xampp-htdocs/admin'),
    '/watchlistd/xampp-htdocs'
  );
  assert.equal(
    detectBasePathFromLocation('/watchlistd/xampp-htdocs/movie/42'),
    '/watchlistd/xampp-htdocs'
  );
});

test('stripBasePath, withBasePath, and resolveAssetUrl handle XAMPP subfolders cleanly', () => {
  assert.equal(stripBasePath('/watchlistd/movie/7', '/watchlistd'), '/movie/7');
  assert.equal(
    stripBasePath('/watchlistd/?director=Stanley+Kubrick', '/watchlistd'),
    '/?director=Stanley+Kubrick'
  );
  assert.equal(withBasePath('/', '/watchlistd'), '/watchlistd/');
  assert.equal(withBasePath('/about', '/watchlistd'), '/watchlistd/about');
  assert.equal(withBasePath('/about', ''), '/about');
  assert.equal(
    resolveAssetUrl('/src/assets/images/hero.jpg', '/watchlistd'),
    '/watchlistd/src/assets/images/hero.jpg'
  );
  assert.equal(
    resolveAssetUrl('/src/assets/images/hero.jpg', ''),
    '/src/assets/images/hero.jpg'
  );
  assert.equal(
    resolveAssetUrl('https://image.tmdb.org/t/p/w500/abc.jpg', '/watchlistd'),
    'https://image.tmdb.org/t/p/w500/abc.jpg'
  );
});

test('sanitizeGroundingUri blocks non-HTTP schemes and extractGroundingSources deduplicates', () => {
  assert.equal(sanitizeGroundingUri('javascript:alert(1)'), null);
  assert.equal(sanitizeGroundingUri('data:text/html,hi'), null);
  assert.equal(
    sanitizeGroundingUri('https://www.bfi.org.uk/sight-and-sound'),
    'https://www.bfi.org.uk/sight-and-sound'
  );

  const sources = extractGroundingSources([
    { web: { uri: 'https://example.com/a', title: 'Article A' } },
    { web: { uri: 'https://example.com/a', title: 'Duplicate A' } },
    { web: { uri: 'javascript:void(0)', title: 'Bad Link' } },
    { web: { uri: 'https://criterion.com/films', title: 'Criterion' } },
  ]);

  assert.deepEqual(sources, [
    { title: 'Article A', uri: 'https://example.com/a' },
    { title: 'Criterion', uri: 'https://criterion.com/films' },
  ]);
});
