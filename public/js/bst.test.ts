import test from 'node:test';
import assert from 'node:assert/strict';
import { RecommendationBST, computeBstRecommendations } from './bst.js';

test('RecommendationBST reverseInOrder returns items sorted descending by score', () => {
  const bst = new RecommendationBST();
  bst.insert(6.4, { id: 1, title: 'Film A', release_year: 1990, director: 'Dir A' }, 'reason a');
  bst.insert(9.1, { id: 2, title: 'Film B', release_year: 1995, director: 'Dir B' }, 'reason b');
  bst.insert(7.8, { id: 3, title: 'Film C', release_year: 2000, director: 'Dir C' }, 'reason c');
  bst.insert(9.1, { id: 4, title: 'Film D', release_year: 2005, director: 'Dir D' }, 'reason d');

  const ranked = bst.reverseInOrder(10);
  assert.equal(ranked.length, 4);
  assert.equal(ranked[0].score, 9.1);
  assert.equal(ranked[1].score, 9.1);
  assert.equal(ranked[2].movie.title, 'Film C');
  assert.equal(ranked[3].movie.title, 'Film A');
  assert.equal(bst.size, 4);
  assert.ok(bst.getHeight() >= 2);
});

test('computeBstRecommendations excludes rated films and elevates matching genre & director', () => {
  const genres = [
    { id: 1, name: 'Drama' },
    { id: 2, name: 'Science Fiction' },
    { id: 9, name: 'Horror' },
  ];
  const candidates = [
    { id: 10, title: 'Solaris', director: 'Andrei Tarkovsky', release_year: 1972, vote_avg: 8.1, vote_count: 1500, popularity: 40, genreIds: [1, 2] },
    { id: 11, title: 'Stalker', director: 'Andrei Tarkovsky', release_year: 1979, vote_avg: 8.2, vote_count: 1800, popularity: 45, genreIds: [1, 2] },
    { id: 12, title: 'Slasher Night', director: 'Unknown', release_year: 2015, vote_avg: 7.9, vote_count: 1600, popularity: 60, genreIds: [9] },
  ];
  const ratedMovies = [
    { movie_id: 10, rating: 5, genreIds: [1, 2], director: 'Andrei Tarkovsky', release_year: 1972 },
  ];

  const out = computeBstRecommendations({ candidates, ratedMovies, genres, globalMean: 7.8, limit: 10 });
  assert.equal(out.recommendations.length, 2);
  assert.equal(out.recommendations[0].movie.id, 11);
  assert.match(out.recommendations[0].reason, /Andrei Tarkovsky/);
  assert.equal(out.treeStats.nodeCount, 2);
  assert.ok(out.treeStats.branches.length >= 1);
});

test('computeBstRecommendations falls back cleanly when user has zero ratings', () => {
  const candidates = [
    { id: 1, title: 'Low Rated', director: 'A', release_year: 1990, vote_avg: 6.2, vote_count: 800, popularity: 10, genreIds: [1] },
    { id: 2, title: 'Masterwork', director: 'B', release_year: 1966, vote_avg: 8.9, vote_count: 3500, popularity: 80, genreIds: [1] },
  ];
  const out = computeBstRecommendations({ candidates, ratedMovies: [], genres: [{ id: 1, name: 'Drama' }], globalMean: 7.8, limit: 5 });
  assert.equal(out.recommendations[0].movie.id, 2);
  assert.equal(out.profile.ratedCount, 0);
});
