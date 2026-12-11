/**
 * Pure Vanilla JavaScript Binary Search Tree Recommendation Engine
 * Decoupled from the DOM so it can be unit-tested directly with node:test.
 */

export class BstNode {
  constructor(score, movie, reason, matchedGenres, directorBonus) {
    this.score = score;
    this.movie = movie;
    this.reason = reason;
    this.matchedGenres = matchedGenres;
    this.directorBonus = directorBonus;
    this.left = null;
    this.right = null;
  }
}

export class RecommendationBST {
  constructor() {
    this.root = null;
    this.size = 0;
  }

  insert(score, movie, reason, matchedGenres = [], directorBonus = 0) {
    const node = new BstNode(score, movie, reason, matchedGenres, directorBonus);
    this.size += 1;
    if (!this.root) {
      this.root = node;
      return;
    }
    let current = this.root;
    while (true) {
      // Break ties deterministically using movie.id so higher scores always sit to the right
      const cmp =
        score !== current.score
          ? score - current.score
          : (current.movie.id || 0) - (movie.id || 0);
      if (cmp < 0) {
        if (!current.left) {
          current.left = node;
          return;
        }
        current = current.left;
      } else {
        if (!current.right) {
          current.right = node;
          return;
        }
        current = current.right;
      }
    }
  }

  /**
   * Reverse in-order traversal (Right -> Node -> Left) yields highest-scoring films first.
   */
  reverseInOrder(limit = 24) {
    const results = [];
    const stack = [];
    let current = this.root;

    while ((current || stack.length > 0) && results.length < limit) {
      while (current) {
        stack.push(current);
        current = current.right;
      }
      current = stack.pop();
      results.push({
        score: Math.round(current.score * 100) / 100,
        movie: current.movie,
        reason: current.reason,
        matchedGenres: current.matchedGenres,
        directorBonus: current.directorBonus,
      });
      current = current.left;
    }

    return results;
  }

  getHeight() {
    const measure = (node) => {
      if (!node) return 0;
      return 1 + Math.max(measure(node.left), measure(node.right));
    };
    return measure(this.root);
  }

  /**
   * Inspects the root and highest-affinity rightmost spine of the BST for transparent explanation.
   */
  inspectBranches(maxNodes = 6) {
    if (!this.root) return [];
    const branches = [];
    let current = this.root;
    let depth = 0;
    let path = 'ROOT';

    while (current && branches.length < maxNodes) {
      branches.push({
        depth,
        path,
        score: Math.round(current.score * 100) / 100,
        title: current.movie.title,
        year: current.movie.release_year,
        director: current.movie.director,
      });
      if (current.right) {
        current = current.right;
        depth += 1;
        path = depth === 1 ? 'RIGHT BRANCH' : `RIGHT ×${depth}`;
      } else if (current.left) {
        current = current.left;
        depth += 1;
        path = `LEFT (DEPTH ${depth})`;
      } else {
        break;
      }
    }

    return branches;
  }
}

/**
 * Computes normalized genre and director affinity weights from rated films.
 * ratedEntries: Array<{ movie_id: number, rating: number, genreIds?: number[], director?: string, release_year?: number }>
 */
export function buildTasteProfile(ratedEntries, genresList = [], catalogById = new Map()) {
  const genreTotals = new Map();
  const directorWeights = new Map();
  let weightedYearSum = 0;
  let totalYearWeight = 0;

  for (const entry of ratedEntries) {
    const rating = Number(entry.rating) || 0;
    if (rating < 1 || rating > 5) continue;

    // Center ratings around 3.0 so 4-5 stars reward and 1-2 stars gently penalize
    const delta = rating - 2.8;
    const movieRef = catalogById.get(entry.movie_id);
    const gIds = Array.isArray(entry.genreIds) && entry.genreIds.length > 0
      ? entry.genreIds
      : (movieRef?.genreIds || []);

    for (const gid of gIds) {
      const prev = genreTotals.get(gid) || { sum: 0, count: 0 };
      prev.sum += delta;
      prev.count += 1;
      genreTotals.set(gid, prev);
    }

    const director = entry.director || movieRef?.director || '';
    if (director) {
      directorWeights.set(director, (directorWeights.get(director) || 0) + delta);
    }

    const year = entry.release_year || movieRef?.release_year;
    if (year && rating >= 4) {
      weightedYearSum += year * rating;
      totalYearWeight += rating;
    }
  }

  const genreNameMap = new Map(genresList.map((g) => [g.id, g.name]));
  const genreAffinities = new Map();
  const topGenres = [];

  for (const [gid, stats] of genreTotals.entries()) {
    const avg = stats.sum / Math.max(1, stats.count);
    const confidence = Math.min(1, stats.count / 3);
    const affinity = avg * (0.65 + 0.35 * confidence);
    genreAffinities.set(gid, affinity);
    topGenres.push({
      id: gid,
      name: genreNameMap.get(gid) || `Genre #${gid}`,
      affinity: Math.round(affinity * 100) / 100,
      count: stats.count,
    });
  }

  topGenres.sort((a, b) => b.affinity - a.affinity || b.count - a.count);

  return {
    genreAffinities,
    directorWeights,
    preferredYear: totalYearWeight > 0 ? Math.round(weightedYearSum / totalYearWeight) : null,
    topGenres: topGenres.slice(0, 5),
    ratedCount: ratedEntries.length,
  };
}

/**
 * Scores all unrated candidate films, inserts them into a RecommendationBST,
 * and returns reverse in-order ranked recommendations plus tree diagnostics.
 * @param {{ candidates?: any[], ratedMovies?: any[], genres?: any[], globalMean?: number, limit?: number }} params
 */
export function computeBstRecommendations({
  candidates = [],
  ratedMovies = [],
  genres = [],
  globalMean = 7.8,
  limit = 24,
}) {
  const catalogById = new Map();
  for (const film of candidates) {
    catalogById.set(film.id, film);
  }

  const ratedSet = new Set(ratedMovies.map((r) => Number(r.movie_id)));
  const profile = buildTasteProfile(ratedMovies, genres, catalogById);
  const genreNameMap = new Map(genres.map((g) => [g.id, g.name]));
  const bst = new RecommendationBST();

  const minVotes = 400;

  for (const movie of candidates) {
    if (ratedSet.has(Number(movie.id))) continue;

    const v = Number(movie.vote_count) || 0;
    const R = Number(movie.vote_avg) || globalMean;
    const bayesian = (v / (v + minVotes)) * R + (minVotes / (v + minVotes)) * globalMean;

    const gIds = Array.isArray(movie.genreIds)
      ? movie.genreIds
      : (Array.isArray(movie.genres) ? movie.genres.map((g) => g.id) : []);

    let genreScore = 0;
    const matchedGenres = [];
    for (const gid of gIds) {
      const aff = profile.genreAffinities.get(gid) || 0;
      genreScore += aff;
      if (aff > 0.25) {
        matchedGenres.push(genreNameMap.get(gid) || '');
      }
    }
    const normalizedGenre = gIds.length > 0 ? genreScore / Math.sqrt(gIds.length) : 0;

    const dirAffinity = profile.directorWeights.get(movie.director) || 0;
    const directorBonus = dirAffinity > 0 ? Math.min(1.6, dirAffinity * 0.65) : 0;

    let eraBonus = 0;
    if (profile.preferredYear && movie.release_year) {
      const diff = Math.abs(movie.release_year - profile.preferredYear);
      if (diff <= 10) eraBonus = 0.35;
      else if (diff <= 20) eraBonus = 0.15;
    }

    const totalScore =
      ratedMovies.length > 0
        ? bayesian * 0.55 + normalizedGenre * 2.2 + directorBonus + eraBonus
        : bayesian + (Number(movie.popularity) || 0) * 0.008;

    let reason = `Archive standing ${movie.vote_avg.toFixed(1)}/10`;
    if (directorBonus > 0.3) {
      reason = `Matches your affinity for director ${movie.director}`;
    } else if (matchedGenres.length > 0) {
      reason = `Strong ${matchedGenres.slice(0, 2).join(' & ')} resonance`;
    } else if (eraBonus > 0.2 && profile.preferredYear) {
      reason = `Aligned with your ${Math.floor(profile.preferredYear / 10) * 10}s cinema preference`;
    }

    bst.insert(totalScore, movie, reason, matchedGenres.filter(Boolean), directorBonus);
  }

  return {
    recommendations: bst.reverseInOrder(limit),
    profile,
    treeStats: {
      nodeCount: bst.size,
      height: bst.getHeight(),
      branches: bst.inspectBranches(6),
    },
  };
}
