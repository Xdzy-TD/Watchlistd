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
  AdminOverviewResponse,
  AdminRatingRecord,
  AdminUserRecord,
  ChatMessageRecord,
  DirectorSummary,
  Genre,
  GroundingSource,
  Movie,
  MovieDetail,
  PosterMotif,
  UserAccount,
} from '../types.ts';
import type { ValidatedAdminMovie } from '../utils/adminValidation.ts';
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
    role: row.role === 'admin' ? 'admin' : 'member',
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

export async function hasAnyAdminUserPg(): Promise<boolean> {
  try {
    const [{ total }] = await db
      .select({ total: count() })
      .from(users)
      .where(and(eq(users.role, 'admin'), isNull(users.deletedAt)));
    return total > 0;
  } catch (error) {
    wrapDbError('Admin existence check failed', error);
  }
}

export async function findAdminUserByEmailPg(email: string): Promise<{
  user: UserAccount;
  passwordHash: string | null;
} | null> {
  try {
    const normalized = email.trim().toLowerCase();
    const rows = await db
      .select()
      .from(users)
      .where(
        and(
          eq(users.email, normalized),
          eq(users.role, 'admin'),
          isNull(users.deletedAt)
        )
      )
      .limit(1);
    if (rows.length === 0) return null;
    const row = rows[0];
    const ratingsCount = await getRatingsCountForUser(row.id);
    return {
      user: formatUserAccount(row, ratingsCount),
      passwordHash: row.passwordHash,
    };
  } catch (error) {
    wrapDbError('Admin lookup failed', error);
  }
}

export async function bootstrapAdminUserPg(
  email: string,
  passwordHash: string
): Promise<UserAccount | null> {
  try {
    const normalized = email.trim().toLowerCase();
    return await db.transaction(async (tx) => {
      const [{ existingAdmins }] = await tx
        .select({ existingAdmins: count() })
        .from(users)
        .where(and(eq(users.role, 'admin'), isNull(users.deletedAt)));

      if (existingAdmins > 0) {
        return null;
      }

      const [inserted] = await tx
        .insert(users)
        .values({
          email: normalized,
          displayName: 'Archive Administrator',
          role: 'admin',
          passwordHash,
          emailVerifiedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: users.email,
          set: {
            role: 'admin',
            passwordHash,
            deletedAt: null,
            emailVerifiedAt: new Date(),
          },
        })
        .returning();

      return formatUserAccount(inserted, 0);
    });
  } catch (error) {
    wrapDbError('Admin bootstrap failed', error);
  }
}

export async function ensureEnvAdminUserPg(
  email: string
): Promise<UserAccount> {
  try {
    const normalized = email.trim().toLowerCase();
    const [row] = await db
      .insert(users)
      .values({
        email: normalized,
        displayName: 'Archive Administrator',
        role: 'admin',
        passwordHash: null,
        emailVerifiedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: users.email,
        set: {
          role: 'admin',
          deletedAt: null,
          emailVerifiedAt: sql`COALESCE(${users.emailVerifiedAt}, NOW())`,
        },
      })
      .returning();
    const ratingsCount = await getRatingsCountForUser(row.id);
    return formatUserAccount(row, ratingsCount);
  } catch (error) {
    wrapDbError('Env admin resolution failed', error);
  }
}

export async function updateAdminPasswordPg(
  userId: number,
  newPasswordHash: string
): Promise<void> {
  try {
    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ passwordHash: newPasswordHash })
        .where(and(eq(users.id, userId), eq(users.role, 'admin')));
      await tx.delete(sessions).where(eq(sessions.userId, userId));
    });
  } catch (error) {
    wrapDbError('Admin password rotation failed', error);
  }
}

export async function getAdminOverviewPg(): Promise<AdminOverviewResponse> {
  try {
    await ensureCatalogSeeded();

    const [[movieStats], [genreStats], [userStats], [ratingStats], [chatStats]] =
      await Promise.all([
        db
          .select({
            total: count(),
            directors: sql<number>`COUNT(DISTINCT ${movies.director})::int`,
          })
          .from(movies),
        db.select({ total: count() }).from(genres),
        db
          .select({ total: count() })
          .from(users)
          .where(isNull(users.deletedAt)),
        db
          .select({
            total: count(),
            avg: sql<number | null>`ROUND(AVG(${ratings.rating})::numeric, 2)::float`,
          })
          .from(ratings),
        db.select({ total: count() }).from(chatMessages),
      ]);

    const genreRows = await db
      .select({
        id: genres.id,
        tmdb_id: genres.tmdbId,
        name: genres.name,
      })
      .from(genres)
      .orderBy(asc(genres.name));

    const genreCountRows = await db
      .select({
        id: genres.id,
        name: genres.name,
        total: count(movieGenres.movieId),
      })
      .from(genres)
      .leftJoin(movieGenres, eq(genres.id, movieGenres.genreId))
      .groupBy(genres.id, genres.name)
      .orderBy(desc(count(movieGenres.movieId)), asc(genres.name));

    const recentRatingRows = await db
      .select({
        userId: ratings.userId,
        userEmail: users.email,
        userDisplayName: users.displayName,
        movieId: ratings.movieId,
        movieTitle: movies.title,
        movieYear: movies.releaseYear,
        rating: ratings.rating,
        ratedAt: ratings.ratedAt,
      })
      .from(ratings)
      .innerJoin(users, eq(ratings.userId, users.id))
      .innerJoin(movies, eq(ratings.movieId, movies.id))
      .orderBy(desc(ratings.ratedAt))
      .limit(20);

    return {
      metrics: {
        moviesCount: movieStats?.total ?? 0,
        directorsCount: movieStats?.directors ?? 0,
        genresCount: genreStats?.total ?? 0,
        usersCount: userStats?.total ?? 0,
        ratingsCount: ratingStats?.total ?? 0,
        chatMessagesCount: chatStats?.total ?? 0,
        averageRating: ratingStats?.avg ?? null,
      },
      genreBreakdown: genreCountRows.map((g) => ({
        id: g.id,
        name: g.name,
        count: g.total,
      })),
      recentRatings: recentRatingRows.map((r) => ({
        user_id: r.userId,
        user_email: r.userEmail,
        user_display_name: r.userDisplayName,
        movie_id: r.movieId,
        movie_title: r.movieTitle,
        movie_year: r.movieYear,
        rating: r.rating,
        rated_at: r.ratedAt.toISOString(),
      })),
      genres: genreRows,
    };
  } catch (error) {
    wrapDbError('Admin overview query failed', error);
  }
}

export async function listAdminUsersPg(): Promise<AdminUserRecord[]> {
  try {
    const rows = await db
      .select({
        id: users.id,
        email: users.email,
        displayName: users.displayName,
        role: users.role,
        uid: users.uid,
        emailVerifiedAt: users.emailVerifiedAt,
        createdAt: users.createdAt,
        ratingsCount: count(ratings.movieId),
      })
      .from(users)
      .leftJoin(ratings, eq(users.id, ratings.userId))
      .where(isNull(users.deletedAt))
      .groupBy(users.id)
      .orderBy(desc(users.createdAt));

    return rows.map((row) => ({
      id: row.id,
      email: row.email,
      display_name: row.displayName,
      role: row.role === 'admin' ? 'admin' : 'member',
      auth_provider: row.uid ? 'google' : 'password',
      email_verified: Boolean(row.emailVerifiedAt),
      ratings_count: row.ratingsCount,
      created_at: row.createdAt.toISOString(),
    }));
  } catch (error) {
    wrapDbError('Admin users query failed', error);
  }
}

export async function deleteMemberByAdminPg(
  targetUserId: number,
  actingAdminId: number
): Promise<{ deleted: boolean; reason?: string }> {
  try {
    if (targetUserId === actingAdminId) {
      return {
        deleted: false,
        reason: 'The active administrator account cannot be removed.',
      };
    }

    const rows = await db
      .select()
      .from(users)
      .where(and(eq(users.id, targetUserId), isNull(users.deletedAt)))
      .limit(1);

    if (rows.length === 0) {
      return { deleted: false, reason: 'Member account not found.' };
    }

    if (rows[0].role === 'admin') {
      return {
        deleted: false,
        reason: 'Administrator accounts cannot be removed from this panel.',
      };
    }

    await deleteUserAccountPg(rows[0].id, rows[0].email);
    return { deleted: true };
  } catch (error) {
    wrapDbError('Admin member deletion failed', error);
  }
}

export async function listAdminRatingsPg(): Promise<AdminRatingRecord[]> {
  try {
    const rows = await db
      .select({
        userId: ratings.userId,
        userEmail: users.email,
        userDisplayName: users.displayName,
        movieId: ratings.movieId,
        movieTitle: movies.title,
        movieYear: movies.releaseYear,
        rating: ratings.rating,
        ratedAt: ratings.ratedAt,
      })
      .from(ratings)
      .innerJoin(users, eq(ratings.userId, users.id))
      .innerJoin(movies, eq(ratings.movieId, movies.id))
      .orderBy(desc(ratings.ratedAt))
      .limit(100);

    return rows.map((r) => ({
      user_id: r.userId,
      user_email: r.userEmail,
      user_display_name: r.userDisplayName,
      movie_id: r.movieId,
      movie_title: r.movieTitle,
      movie_year: r.movieYear,
      rating: r.rating,
      rated_at: r.ratedAt.toISOString(),
    }));
  } catch (error) {
    wrapDbError('Admin ratings query failed', error);
  }
}

export async function deleteRatingByAdminPg(
  userId: number,
  movieId: number
): Promise<boolean> {
  try {
    const removed = await db
      .delete(ratings)
      .where(and(eq(ratings.userId, userId), eq(ratings.movieId, movieId)))
      .returning({ movieId: ratings.movieId });
    return removed.length > 0;
  } catch (error) {
    wrapDbError('Admin rating deletion failed', error);
  }
}

export async function createMovieByAdminPg(
  data: ValidatedAdminMovie
): Promise<Movie> {
  try {
    await ensureCatalogSeeded();
    const createdRow = await db.transaction(async (tx) => {
      const [maxIds] = await tx
        .select({
          maxId: sql<number>`COALESCE(MAX(${movies.id}), 0)::int`,
          maxTmdbId: sql<number>`COALESCE(MAX(${movies.tmdbId}), 900000)::int`,
        })
        .from(movies);

      const nextId = (maxIds?.maxId ?? 0) + 1;
      const nextTmdbId = Math.max(900000, (maxIds?.maxTmdbId ?? 900000)) + 1;

      const [inserted] = await tx
        .insert(movies)
        .values({
          id: nextId,
          tmdbId: nextTmdbId,
          title: data.title,
          releaseYear: data.release_year,
          overview: data.overview,
          posterPath: data.poster_path,
          director: data.director,
          runtimeMin: data.runtime_min,
          country: data.country,
          motif: data.motif,
          paletteJson: JSON.stringify(['#102B54', '#1E4680', '#E6C690']),
          visualNote: data.visual_note,
          popularity: 72.0,
          voteAvg: data.vote_avg,
          voteCount: 1,
        })
        .returning();

      await tx.insert(movieGenres).values(
        data.genreIds.map((genreId) => ({
          movieId: inserted.id,
          genreId,
        }))
      );

      return inserted;
    });

    const [hydrated] = await hydratePgMovies([createdRow], null);
    return hydrated;
  } catch (error) {
    wrapDbError('Admin movie creation failed', error);
  }
}

export async function updateMovieByAdminPg(
  movieId: number,
  data: ValidatedAdminMovie
): Promise<Movie | null> {
  try {
    await ensureCatalogSeeded();
    const updatedRow = await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(movies)
        .set({
          title: data.title,
          releaseYear: data.release_year,
          overview: data.overview,
          posterPath: data.poster_path,
          director: data.director,
          runtimeMin: data.runtime_min,
          country: data.country,
          motif: data.motif,
          visualNote: data.visual_note,
          voteAvg: data.vote_avg,
        })
        .where(eq(movies.id, movieId))
        .returning();

      if (!updated) return null;

      await tx.delete(movieGenres).where(eq(movieGenres.movieId, movieId));
      await tx.insert(movieGenres).values(
        data.genreIds.map((genreId) => ({
          movieId,
          genreId,
        }))
      );

      return updated;
    });

    if (!updatedRow) return null;
    const [hydrated] = await hydratePgMovies([updatedRow], null);
    return hydrated;
  } catch (error) {
    wrapDbError('Admin movie update failed', error);
  }
}

export async function deleteMovieByAdminPg(movieId: number): Promise<boolean> {
  try {
    const deleted = await db
      .delete(movies)
      .where(eq(movies.id, movieId))
      .returning({ id: movies.id });
    return deleted.length > 0;
  } catch (error) {
    wrapDbError('Admin movie deletion failed', error);
  }
}

