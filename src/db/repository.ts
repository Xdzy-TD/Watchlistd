import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  isNull,
  lt,
  ne,
  or,
  sql,
} from 'drizzle-orm';
import { CATALOG_MOVIES, GENRES } from '../data/catalog.ts';
import type {
  ChatMessageRecord,
  DirectorSummary,
  Genre,
  GroundingSource,
  Movie,
  MovieDetail,
  PosterMotif,
  UserAccount,
} from '../types.ts';
import { db } from './index.ts';
import {
  chatMessages,
  genres,
  loginAttempts,
  movieGenres,
  movies,
  passwordResets,
  ratings,
  sessions,
  users,
} from './schema.ts';

let seedPromise: Promise<void> | null = null;

function wrapDbError(context: string, error: unknown): never {
  console.error(`${context}:`, error);
  throw new Error('Database query failed. Please try again later.', {
    cause: error,
  });
}

export async function ensureCatalogSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      try {
        const [{ total }] = await db
          .select({ total: count() })
          .from(movies);

        if (total >= CATALOG_MOVIES.length) {
          return;
        }

        await db
          .insert(genres)
          .values(
            GENRES.map((g) => ({
              id: g.id,
              tmdbId: g.tmdb_id,
              name: g.name,
            }))
          )
          .onConflictDoUpdate({
            target: genres.id,
            set: {
              tmdbId: sql`excluded.tmdb_id`,
              name: sql`excluded.name`,
            },
          });

        const movieValues = CATALOG_MOVIES.map((m) => ({
          id: m.id,
          tmdbId: m.tmdb_id,
          title: m.title,
          releaseYear: m.release_year,
          overview: m.overview,
          posterPath: m.poster_path,
          director: m.director,
          runtimeMin: m.runtime_min,
          country: m.country,
          motif: m.motif,
          paletteJson: JSON.stringify(m.palette),
          visualNote: m.visual_note,
          popularity: m.popularity,
          voteAvg: m.vote_avg,
          voteCount: m.vote_count,
        }));

        const chunkSize = 50;
        for (let i = 0; i < movieValues.length; i += chunkSize) {
          await db
            .insert(movies)
            .values(movieValues.slice(i, i + chunkSize))
            .onConflictDoUpdate({
              target: movies.id,
              set: {
                tmdbId: sql`excluded.tmdb_id`,
                title: sql`excluded.title`,
                releaseYear: sql`excluded.release_year`,
                overview: sql`excluded.overview`,
                posterPath: sql`excluded.poster_path`,
                director: sql`excluded.director`,
                runtimeMin: sql`excluded.runtime_min`,
                country: sql`excluded.country`,
                motif: sql`excluded.motif`,
                paletteJson: sql`excluded.palette_json`,
                visualNote: sql`excluded.visual_note`,
                popularity: sql`excluded.popularity`,
                voteAvg: sql`excluded.vote_avg`,
                voteCount: sql`excluded.vote_count`,
              },
            });
        }

        const linkValues: Array<{ movieId: number; genreId: number }> = [];
        for (const m of CATALOG_MOVIES) {
          for (const genreId of m.genreIds) {
            linkValues.push({ movieId: m.id, genreId });
          }
        }
        for (let i = 0; i < linkValues.length; i += 100) {
          await db
            .insert(movieGenres)
            .values(linkValues.slice(i, i + 100))
            .onConflictDoNothing();
        }
      } catch (error) {
        seedPromise = null;
        wrapDbError('Catalog seeding failed', error);
      }
    })();
  }
  await seedPromise;
}

type PgMovieRow = typeof movies.$inferSelect;

async function hydratePgMovies(
  rows: PgMovieRow[],
  userId: number | null
): Promise<Movie[]> {
  if (rows.length === 0) return [];

  const allGenres = await db
    .select({
      id: genres.id,
      tmdb_id: genres.tmdbId,
      name: genres.name,
    })
    .from(genres)
    .orderBy(asc(genres.name));

  const genreMap = new Map<number, Genre>(allGenres.map((g) => [g.id, g]));
  const ids = rows.map((r) => r.id);

  const linkRows = await db
    .select({
      movieId: movieGenres.movieId,
      genreId: movieGenres.genreId,
    })
    .from(movieGenres)
    .where(inArray(movieGenres.movieId, ids));

  const genresByMovie = new Map<number, Genre[]>();
  for (const link of linkRows) {
    const genre = genreMap.get(link.genreId);
    if (!genre) continue;
    const list = genresByMovie.get(link.movieId) ?? [];
    list.push(genre);
    genresByMovie.set(link.movieId, list);
  }

  const userRatingsMap = new Map<number, number>();
  if (userId) {
    const ratingRows = await db
      .select({
        movieId: ratings.movieId,
        rating: ratings.rating,
      })
      .from(ratings)
      .where(and(eq(ratings.userId, userId), inArray(ratings.movieId, ids)));

    for (const r of ratingRows) {
      userRatingsMap.set(r.movieId, r.rating);
    }
  }

  return rows.map((row) => {
    const movieGenreList = genresByMovie.get(row.id) ?? [];
    let palette: [string, string, string] = ['#0F1012', '#26282E', '#C5A572'];
    try {
      const parsed = JSON.parse(row.paletteJson);
      if (Array.isArray(parsed) && parsed.length === 3) {
        palette = parsed as [string, string, string];
      }
    } catch {
      // default palette
    }

    return {
      id: row.id,
      tmdb_id: row.tmdbId,
      title: row.title,
      release_year: row.releaseYear,
      overview: row.overview,
      poster_path: row.posterPath,
      director: row.director,
      runtime_min: row.runtimeMin,
      country: row.country,
      motif: row.motif as PosterMotif,
      palette,
      visual_note: row.visualNote,
      popularity: row.popularity,
      vote_avg: row.voteAvg,
      vote_count: row.voteCount,
      genres: movieGenreList,
      genreIds: movieGenreList.map((g) => g.id),
      user_rating: userRatingsMap.get(row.id) ?? null,
    };
  });
}

function formatUserAccount(
  row: typeof users.$inferSelect,
  ratingsCount: number
): UserAccount {
  return {
    id: row.id,
    email: row.email,
    display_name: row.displayName,
    email_verified_at: row.emailVerifiedAt
      ? row.emailVerifiedAt.toISOString()
      : null,
    created_at: row.createdAt.toISOString(),
    ratings_count: ratingsCount,
    auth_provider: row.uid ? 'google' : 'password',
  };
}

export async function getRatingsCountForUser(userId: number): Promise<number> {
  const [{ cnt }] = await db
    .select({ cnt: count() })
    .from(ratings)
    .where(eq(ratings.userId, userId));
  return cnt;
}

export async function getOrCreateFirebaseUser(
  uid: string,
  email: string,
  displayName: string
): Promise<UserAccount> {
  try {
    const cleanEmail = email.trim().toLowerCase();
    const cleanName =
      displayName.trim().replace(/\s+/g, ' ').slice(0, 80) ||
      cleanEmail.split('@')[0] ||
      'Member';

    const existingByEmail = await db
      .select()
      .from(users)
      .where(eq(users.email, cleanEmail))
      .limit(1);

    let userRow: typeof users.$inferSelect;
    if (existingByEmail[0] && existingByEmail[0].uid !== uid) {
      const [updated] = await db
        .update(users)
        .set({
          uid,
          displayName: existingByEmail[0].displayName || cleanName,
          emailVerifiedAt: existingByEmail[0].emailVerifiedAt ?? new Date(),
          deletedAt: null,
        })
        .where(eq(users.id, existingByEmail[0].id))
        .returning();
      userRow = updated;
    } else {
      const [upserted] = await db
        .insert(users)
        .values({
          uid,
          email: cleanEmail,
          displayName: cleanName,
          emailVerifiedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: {
            email: cleanEmail,
            displayName: cleanName,
            emailVerifiedAt: sql`COALESCE(${users.emailVerifiedAt}, NOW())`,
            deletedAt: null,
          },
        })
        .returning();
      userRow = upserted;
    }

    const ratingsCount = await getRatingsCountForUser(userRow.id);
    return formatUserAccount(userRow, ratingsCount);
  } catch (error) {
    wrapDbError('Firebase user sync failed', error);
  }
}

export async function findUserByEmailPg(email: string) {
  try {
    const rows = await db
      .select()
      .from(users)
      .where(and(eq(users.email, email), isNull(users.deletedAt)))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    wrapDbError('User lookup failed', error);
  }
}

export async function createPasswordUserPg(
  email: string,
  displayName: string,
  passwordHash: string
): Promise<UserAccount> {
  try {
    const [inserted] = await db
      .insert(users)
      .values({
        email,
        displayName,
        passwordHash,
      })
      .returning();
    return formatUserAccount(inserted, 0);
  } catch (error) {
    wrapDbError('User registration failed', error);
  }
}

export async function markEmailVerifiedPg(userId: number): Promise<UserAccount | null> {
  try {
    const [updated] = await db
      .update(users)
      .set({ emailVerifiedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();
    if (!updated) return null;
    const ratingsCount = await getRatingsCountForUser(userId);
    return formatUserAccount(updated, ratingsCount);
  } catch (error) {
    wrapDbError('Email verification update failed', error);
  }
}

export async function createSessionPg(
  tokenHash: string,
  userId: number,
  csrfToken: string,
  createdAt: number,
  expiresAt: number
): Promise<void> {
  try {
    await db.insert(sessions).values({
      tokenHash,
      userId,
      csrfToken,
      createdAt,
      expiresAt,
    });
  } catch (error) {
    wrapDbError('Session creation failed', error);
  }
}

export async function resolveSessionByHashPg(tokenHash: string) {
  try {
    const rows = await db
      .select({
        tokenHash: sessions.tokenHash,
        csrfToken: sessions.csrfToken,
        expiresAt: sessions.expiresAt,
        user: users,
      })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(and(eq(sessions.tokenHash, tokenHash), isNull(users.deletedAt)))
      .limit(1);

    const row = rows[0];
    if (!row) return null;

    if (row.expiresAt < Date.now()) {
      await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
      return null;
    }

    const ratingsCount = await getRatingsCountForUser(row.user.id);
    return {
      tokenHash: row.tokenHash,
      csrfToken: row.csrfToken,
      user: formatUserAccount(row.user, ratingsCount),
    };
  } catch (error) {
    wrapDbError('Session resolution failed', error);
  }
}

export async function deleteSessionByHashPg(tokenHash: string): Promise<void> {
  try {
    await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
  } catch (error) {
    wrapDbError('Session deletion failed', error);
  }
}

export async function isLoginRateLimitedPg(
  email: string,
  ip: string,
  windowStartMs: number
): Promise<boolean> {
  try {
    const [{ cnt }] = await db
      .select({ cnt: count() })
      .from(loginAttempts)
      .where(
        and(
          eq(loginAttempts.email, email),
          eq(loginAttempts.ip, ip),
          gte(loginAttempts.attemptedAt, windowStartMs)
        )
      );
    return cnt >= 5;
  } catch (error) {
    wrapDbError('Login rate-limit check failed', error);
  }
}

export async function recordFailedLoginPg(
  email: string,
  ip: string
): Promise<void> {
  try {
    await db.insert(loginAttempts).values({
      email,
      ip,
      attemptedAt: Date.now(),
    });
  } catch (error) {
    wrapDbError('Failed login recording failed', error);
  }
}

export async function clearFailedLoginsPg(
  email: string,
  ip: string
): Promise<void> {
  try {
    await db
      .delete(loginAttempts)
      .where(and(eq(loginAttempts.email, email), eq(loginAttempts.ip, ip)));
  } catch (error) {
    wrapDbError('Clear login attempts failed', error);
  }
}

export async function createPasswordResetPg(
  userId: number,
  tokenHash: string,
  expiresAt: number
): Promise<void> {
  try {
    await db.insert(passwordResets).values({
      userId,
      tokenHash,
      expiresAt,
    });
  } catch (error) {
    wrapDbError('Password reset creation failed', error);
  }
}

export async function consumePasswordResetPg(
  tokenHash: string,
  newPasswordHash: string
): Promise<boolean> {
  try {
    const now = Date.now();
    const rows = await db
      .select()
      .from(passwordResets)
      .where(eq(passwordResets.tokenHash, tokenHash))
      .limit(1);

    const resetRow = rows[0];
    if (!resetRow || resetRow.usedAt !== null || resetRow.expiresAt < now) {
      return false;
    }

    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ passwordHash: newPasswordHash })
        .where(eq(users.id, resetRow.userId));
      await tx
        .update(passwordResets)
        .set({ usedAt: now })
        .where(eq(passwordResets.id, resetRow.id));
      await tx.delete(sessions).where(eq(sessions.userId, resetRow.userId));
    });
    return true;
  } catch (error) {
    wrapDbError('Password reset consumption failed', error);
  }
}

export async function listMoviesPg(params: {
  q: string;
  director: string;
  genreId: number | null;
  year: number | null;
  decade: number | null;
  sort: string;
  page: number;
  userId: number | null;
}) {
  try {
    await ensureCatalogSeeded();
    const perPage = 24;

    const conditions = [];

    if (params.q.length > 0) {
      const pattern = `%${params.q}%`;
      conditions.push(
        or(
          ilike(movies.title, pattern),
          ilike(movies.director, pattern),
          ilike(movies.overview, pattern)
        )
      );
    }

    if (params.director.length > 0) {
      conditions.push(eq(movies.director, params.director));
    }

    if (params.genreId !== null) {
      const matchingGenreMovies = await db
        .select({ movieId: movieGenres.movieId })
        .from(movieGenres)
        .where(eq(movieGenres.genreId, params.genreId));

      const allowedIds = matchingGenreMovies.map((r) => r.movieId);
      if (allowedIds.length === 0) {
        conditions.push(sql`FALSE`);
      } else {
        conditions.push(inArray(movies.id, allowedIds));
      }
    }

    if (params.year !== null) {
      conditions.push(eq(movies.releaseYear, params.year));
    } else if (params.decade !== null) {
      conditions.push(
        and(
          gte(movies.releaseYear, params.decade),
          lt(movies.releaseYear, params.decade + 10)
        )
      );
    }

    const whereExpr = conditions.length > 0 ? and(...conditions) : undefined;

    const [{ total }] = await db
      .select({ total: count() })
      .from(movies)
      .where(whereExpr);

    const totalPages = Math.max(1, Math.ceil(total / perPage));
    const safePage = Math.min(Math.max(1, params.page), totalPages);
    const offset = (safePage - 1) * perPage;

    let orderByClauses;
    if (params.sort === 'rating') {
      orderByClauses = [
        desc(movies.voteAvg),
        desc(movies.voteCount),
        asc(movies.id),
      ];
    } else if (params.sort === 'newest') {
      orderByClauses = [
        desc(movies.releaseYear),
        desc(movies.popularity),
        asc(movies.id),
      ];
    } else if (params.sort === 'oldest') {
      orderByClauses = [
        asc(movies.releaseYear),
        desc(movies.popularity),
        asc(movies.id),
      ];
    } else if (params.sort === 'title') {
      orderByClauses = [asc(movies.title), asc(movies.id)];
    } else {
      orderByClauses = [
        desc(movies.popularity),
        desc(movies.voteAvg),
        asc(movies.id),
      ];
    }

    const rows = await db
      .select()
      .from(movies)
      .where(whereExpr)
      .orderBy(...orderByClauses)
      .limit(perPage)
      .offset(offset);

    const hydratedMovies = await hydratePgMovies(rows, params.userId);

    const allGenres = await db
      .select({
        id: genres.id,
        tmdb_id: genres.tmdbId,
        name: genres.name,
      })
      .from(genres)
      .orderBy(asc(genres.name));

    const directorRows = await db
      .select({
        name: movies.director,
        count: count(),
      })
      .from(movies)
      .groupBy(movies.director)
      .orderBy(sql`LOWER(${movies.director}) ASC`);

    const directorsList: DirectorSummary[] = directorRows.map((d) => ({
      name: d.name,
      count: Number(d.count),
    }));

    const yearRows = await db
      .selectDistinct({ releaseYear: movies.releaseYear })
      .from(movies)
      .orderBy(desc(movies.releaseYear));

    return {
      movies: hydratedMovies,
      total,
      page: safePage,
      perPage,
      totalPages,
      genres: allGenres,
      directors: directorsList,
      years: yearRows.map((y) => y.releaseYear),
    };
  } catch (error) {
    wrapDbError('Catalogue query failed', error);
  }
}

export async function getMovieDetailPg(
  id: number,
  userId: number | null
): Promise<MovieDetail | null> {
  try {
    await ensureCatalogSeeded();
    const rows = await db
      .select()
      .from(movies)
      .where(eq(movies.id, id))
      .limit(1);

    if (!rows[0]) return null;

    const [movie] = await hydratePgMovies(rows, userId);

    const [stats] = await db
      .select({
        avgRating: sql<string | null>`AVG(${ratings.rating})`,
        cnt: count(),
      })
      .from(ratings)
      .where(eq(ratings.movieId, id));

    let related: Movie[] = [];
    if (movie.genreIds.length > 0) {
      const relatedLinks = await db
        .selectDistinct({ movieId: movieGenres.movieId })
        .from(movieGenres)
        .where(
          and(
            inArray(movieGenres.genreId, movie.genreIds),
            ne(movieGenres.movieId, id)
          )
        );
      const relatedIds = relatedLinks.map((r) => r.movieId);
      if (relatedIds.length > 0) {
        const relatedRows = await db
          .select()
          .from(movies)
          .where(inArray(movies.id, relatedIds))
          .orderBy(desc(movies.popularity), desc(movies.voteAvg))
          .limit(6);
        related = await hydratePgMovies(relatedRows, userId);
      }
    }

    const avgNumeric = stats?.avgRating !== null ? Number(stats.avgRating) : null;

    return {
      ...movie,
      community_avg:
        avgNumeric !== null && !Number.isNaN(avgNumeric)
          ? Math.round(avgNumeric * 10) / 10
          : null,
      community_count: Number(stats?.cnt ?? 0),
      related,
    };
  } catch (error) {
    wrapDbError('Movie detail query failed', error);
  }
}

export async function upsertRatingPg(
  userId: number,
  movieId: number,
  rating: number
): Promise<{ found: boolean; ratingsCount: number }> {
  try {
    await ensureCatalogSeeded();
    const exists = await db
      .select({ id: movies.id })
      .from(movies)
      .where(eq(movies.id, movieId))
      .limit(1);

    if (!exists[0]) {
      return { found: false, ratingsCount: 0 };
    }

    await db
      .insert(ratings)
      .values({
        userId,
        movieId,
        rating,
        ratedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [ratings.userId, ratings.movieId],
        set: {
          rating,
          ratedAt: new Date(),
        },
      });

    const ratingsCount = await getRatingsCountForUser(userId);
    return { found: true, ratingsCount };
  } catch (error) {
    wrapDbError('Rating save failed', error);
  }
}

export async function deleteRatingPg(
  userId: number,
  movieId: number
): Promise<number> {
  try {
    await db
      .delete(ratings)
      .where(and(eq(ratings.userId, userId), eq(ratings.movieId, movieId)));
    return getRatingsCountForUser(userId);
  } catch (error) {
    wrapDbError('Rating removal failed', error);
  }
}

export async function getUserRatingsPg(userId: number) {
  try {
    await ensureCatalogSeeded();
    const joined = await db
      .select({
        movie: movies,
        rating: ratings.rating,
        ratedAt: ratings.ratedAt,
      })
      .from(ratings)
      .innerJoin(movies, eq(movies.id, ratings.movieId))
      .where(eq(ratings.userId, userId))
      .orderBy(desc(ratings.ratedAt), asc(movies.title));

    const hydrated = await hydratePgMovies(
      joined.map((j) => j.movie),
      userId
    );

    return hydrated.map((movie, idx) => ({
      movie_id: movie.id,
      rating: joined[idx].rating,
      rated_at: joined[idx].ratedAt.toISOString(),
      movie,
    }));
  } catch (error) {
    wrapDbError('User ratings query failed', error);
  }
}

export async function getRecommendationsDataPg(userId: number | null) {
  try {
    await ensureCatalogSeeded();
    const allGenres = await db
      .select({
        id: genres.id,
        tmdb_id: genres.tmdbId,
        name: genres.name,
      })
      .from(genres)
      .orderBy(asc(genres.name));

    const [meanRow] = await db
      .select({ globalMean: sql<string | null>`AVG(${movies.voteAvg})` })
      .from(movies);
    const globalMean =
      meanRow?.globalMean !== null ? Number(meanRow.globalMean) : 7.8;

    if (!userId) {
      const rows = await db
        .select()
        .from(movies)
        .orderBy(desc(movies.popularity))
        .limit(500);
      const candidates = await hydratePgMovies(rows, null);
      return {
        candidates,
        ratedMovies: [],
        globalMean,
        genres: allGenres,
        authenticated: false,
      };
    }

    const userRatedRows = await db
      .select({
        movieId: ratings.movieId,
        rating: ratings.rating,
      })
      .from(ratings)
      .where(eq(ratings.userId, userId));

    const ratedIds = userRatedRows.map((r) => r.movieId);

    const candidateRows = await db
      .select()
      .from(movies)
      .where(
        ratedIds.length > 0
          ? sql`${movies.id} NOT IN (${sql.join(
              ratedIds.map((id) => sql`${id}`),
              sql`, `
            )})`
          : undefined
      )
      .orderBy(desc(movies.popularity))
      .limit(500);

    const candidates = await hydratePgMovies(candidateRows, userId);

    const ratedGenreLinks =
      ratedIds.length > 0
        ? await db
            .select({
              movieId: movieGenres.movieId,
              genreId: movieGenres.genreId,
            })
            .from(movieGenres)
            .where(inArray(movieGenres.movieId, ratedIds))
        : [];

    const genreIdsByMovie = new Map<number, number[]>();
    for (const link of ratedGenreLinks) {
      const arr = genreIdsByMovie.get(link.movieId) ?? [];
      arr.push(link.genreId);
      genreIdsByMovie.set(link.movieId, arr);
    }

    const ratedMovies = userRatedRows.map((r) => ({
      movie_id: r.movieId,
      rating: r.rating,
      genreIds: genreIdsByMovie.get(r.movieId) ?? [],
    }));

    return {
      candidates,
      ratedMovies,
      globalMean,
      genres: allGenres,
      authenticated: true,
    };
  } catch (error) {
    wrapDbError('Recommendations query failed', error);
  }
}

export async function getChatHistoryPg(
  userId: number
): Promise<ChatMessageRecord[]> {
  try {
    const rows = await db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.userId, userId))
      .orderBy(asc(chatMessages.id))
      .limit(50);

    return rows.map((row) => {
      let sources: GroundingSource[] = [];
      if (row.sourcesJson) {
        try {
          const parsed = JSON.parse(row.sourcesJson);
          if (Array.isArray(parsed)) {
            sources = parsed;
          }
        } catch {
          sources = [];
        }
      }
      return {
        id: String(row.id),
        role: row.role === 'model' ? 'model' : 'user',
        content: row.content,
        sources,
        createdAt: row.createdAt.toISOString(),
      };
    });
  } catch (error) {
    wrapDbError('Chat history query failed', error);
  }
}

export async function saveChatExchangePg(
  userId: number,
  userMessage: string,
  assistantReply: string,
  sources: GroundingSource[]
): Promise<void> {
  try {
    await db.insert(chatMessages).values([
      {
        userId,
        role: 'user',
        content: userMessage,
        sourcesJson: null,
      },
      {
        userId,
        role: 'model',
        content: assistantReply,
        sourcesJson: sources.length > 0 ? JSON.stringify(sources) : null,
      },
    ]);
  } catch (error) {
    wrapDbError('Chat persistence failed', error);
  }
}

export async function clearChatHistoryPg(userId: number): Promise<void> {
  try {
    await db.delete(chatMessages).where(eq(chatMessages.userId, userId));
  } catch (error) {
    wrapDbError('Chat history deletion failed', error);
  }
}

export async function getExportDataPg(user: UserAccount) {
  try {
    const userRatings = await db
      .select({
        movie_id: ratings.movieId,
        title: movies.title,
        release_year: movies.releaseYear,
        director: movies.director,
        rating: ratings.rating,
        rated_at: ratings.ratedAt,
      })
      .from(ratings)
      .innerJoin(movies, eq(movies.id, ratings.movieId))
      .where(eq(ratings.userId, user.id))
      .orderBy(desc(ratings.ratedAt));

    const conciergeHistory = await getChatHistoryPg(user.id);

    return {
      service: 'watchlistd',
      exported_at: new Date().toISOString(),
      account: {
        id: user.id,
        email: user.email,
        display_name: user.display_name,
        email_verified_at: user.email_verified_at,
        created_at: user.created_at,
      },
      ratings: userRatings.map((r) => ({
        ...r,
        rated_at: r.rated_at.toISOString(),
      })),
      concierge_history: conciergeHistory,
    };
  } catch (error) {
    wrapDbError('Personal data export failed', error);
  }
}

export async function deleteUserAccountPg(
  userId: number,
  email: string
): Promise<void> {
  try {
    await db.transaction(async (tx) => {
      await tx.delete(ratings).where(eq(ratings.userId, userId));
      await tx.delete(chatMessages).where(eq(chatMessages.userId, userId));
      await tx.delete(sessions).where(eq(sessions.userId, userId));
      await tx.delete(passwordResets).where(eq(passwordResets.userId, userId));
      await tx
        .delete(loginAttempts)
        .where(eq(loginAttempts.email, email.toLowerCase()));
      await tx.delete(users).where(eq(users.id, userId));
    });
  } catch (error) {
    wrapDbError('Account deletion failed', error);
  }
}
