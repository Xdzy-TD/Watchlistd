import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMoviesQuery, filterDirectors, groupDirectorsAlphabetically } from './filters.js';

test('filterDirectors sorts alphabetically and matches case-insensitively', () => {
  const list = [
    { name: 'Wong Kar-wai', count: 4 },
    { name: 'Akira Kurosawa', count: 7 },
    { name: 'Agnès Varda', count: 3 },
  ];
  const all = filterDirectors(list, '');
  assert.deepEqual(all.map((d) => d.name), ['Agnès Varda', 'Akira Kurosawa', 'Wong Kar-wai']);

  const kurosawa = filterDirectors(list, 'kuro');
  assert.equal(kurosawa.length, 1);
  assert.equal(kurosawa[0].name, 'Akira Kurosawa');
});

test('groupDirectorsAlphabetically groups by uppercase initial letter', () => {
  const grouped = groupDirectorsAlphabetically([
    { name: 'Akira Kurosawa', count: 7 },
    { name: 'Andrei Tarkovsky', count: 5 },
    { name: 'Bong Joon-ho', count: 4 },
  ]);
  assert.equal(grouped.length, 2);
  assert.equal(grouped[0][0], 'A');
  assert.equal(grouped[0][1].length, 2);
  assert.equal(grouped[1][0], 'B');
});

test('buildMoviesQuery builds clean query string omitting empty defaults', () => {
  assert.equal(buildMoviesQuery({ q: '  Stalker ', director: 'Andrei Tarkovsky', page: 2 }), '?q=Stalker&director=Andrei+Tarkovsky&page=2');
  assert.equal(buildMoviesQuery({ q: '', page: 1 }), '');
});
