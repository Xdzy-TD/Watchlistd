import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MOVIE_QUOTES,
  getNextQuoteIndex,
  getPrevQuoteIndex,
  getQuoteForFilm,
} from './quotes.js';

test('MOVIE_QUOTES contains curated quotes with film title and year', () => {
  assert.ok(MOVIE_QUOTES.length >= 15);
  for (const q of MOVIE_QUOTES) {
    assert.ok(q.quote.length > 10);
    assert.ok(q.film.length > 1);
    assert.ok(q.year >= 1920);
  }
});

test('getNextQuoteIndex and getPrevQuoteIndex wrap cleanly around bounds', () => {
  assert.equal(getNextQuoteIndex(0, 5), 1);
  assert.equal(getNextQuoteIndex(4, 5), 0);
  assert.equal(getPrevQuoteIndex(0, 5), 4);
  assert.equal(getPrevQuoteIndex(2, 5), 1);
});

test('getQuoteForFilm matches exact film quote when available and falls back deterministically', () => {
  const exact = getQuoteForFilm({ id: 1, title: 'The Godfather' });
  assert.equal(exact.isFilmQuote, true);
  assert.match(exact.quote, /offer he can’t refuse/i);

  const fallback = getQuoteForFilm({ id: 999, title: 'Rare Archival Short' });
  assert.equal(fallback.isFilmQuote, false);
  assert.ok(fallback.quote.length > 10);
  assert.ok(fallback.attribution.length > 3);
});
