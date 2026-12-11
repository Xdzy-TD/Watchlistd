import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDirectorCataloguePath,
  filterDirectors,
  parseDirectorFromSearch,
} from './directorFilter';
import type { DirectorSummary } from '../types';

const SAMPLE_DIRECTORS: DirectorSummary[] = [
  { name: 'Akira Kurosawa', count: 5 },
  { name: 'Alejandro González Iñárritu', count: 2 },
  { name: 'Alfonso Cuarón', count: 2 },
  { name: 'Denis Villeneuve', count: 7 },
  { name: 'Stanley Kubrick', count: 8 },
  { name: 'Wong Kar-wai', count: 4 },
];

test('filterDirectors returns full alphabetical list for empty or whitespace queries', () => {
  assert.deepEqual(filterDirectors(SAMPLE_DIRECTORS, ''), SAMPLE_DIRECTORS);
  assert.deepEqual(filterDirectors(SAMPLE_DIRECTORS, '   '), SAMPLE_DIRECTORS);
});

test('filterDirectors matches case-insensitively across substrings and multi-word tokens', () => {
  const kubrick = filterDirectors(SAMPLE_DIRECTORS, 'kubr');
  assert.deepEqual(kubrick, [{ name: 'Stanley Kubrick', count: 8 }]);

  const wong = filterDirectors(SAMPLE_DIRECTORS, 'wong wai');
  assert.deepEqual(wong, [{ name: 'Wong Kar-wai', count: 4 }]);
});

test('filterDirectors matches diacritic-insensitively for international auteurs', () => {
  const inarritu = filterDirectors(SAMPLE_DIRECTORS, 'inarritu');
  assert.deepEqual(inarritu, [
    { name: 'Alejandro González Iñárritu', count: 2 },
  ]);

  const cuaron = filterDirectors(SAMPLE_DIRECTORS, 'cuaron');
  assert.deepEqual(cuaron, [{ name: 'Alfonso Cuarón', count: 2 }]);
});

test('buildDirectorCataloguePath and parseDirectorFromSearch round-trip auteur names cleanly', () => {
  const path = buildDirectorCataloguePath('Wong Kar-wai');
  assert.equal(path, '/?director=Wong+Kar-wai#catalogue');

  const queryPart = path.split('?')[1].split('#')[0];
  assert.equal(parseDirectorFromSearch(queryPart), 'Wong Kar-wai');

  const accentedPath = buildDirectorCataloguePath('Alfonso Cuarón');
  const accentedQuery = accentedPath.split('?')[1].split('#')[0];
  assert.equal(parseDirectorFromSearch(`?${accentedQuery}`), 'Alfonso Cuarón');

  assert.equal(buildDirectorCataloguePath('   '), '/');
  assert.equal(parseDirectorFromSearch(''), '');
});
