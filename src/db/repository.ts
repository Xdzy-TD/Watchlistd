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
  lte,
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
  DiscoverPayload,
  Genre,
  GroundingSource,
  LiveFilmBrief,
  Movie,
  MovieDetail,
  PosterMotif,
  ReviewRecord,
  UserAccount,
} from '../types.ts';
import type { ValidatedAdminMovie } from '../utils/adminValidation.ts';
import { db } from './index.ts';
import {
  chatMessages,
  filmLiveBriefs,
  genres,
  loginAttempts,
  movieGenres,
  movies,
  passwordResets,
  ratings,
  reviewLikes,
  reviews,
  sessions,
  users,
} from './schema.ts';

let seedPromise: Promise<void> | null = null;
let seededComplete = false;

function wrapDbError(context: string, error: unknown): never {
  console.error(`${context}:`, error);
  throw new Error('Database query failed. Please try again later.', {
    cause: error,
  });
}

const STARTER_REVIEWS: Array<{
  title: string;
  author_name: string;
  rating: number;
  headline: string;
  body: string;
  contains_spoilers?: boolean;
  likes_count: number;
  critique_style: string;
  depth_score: number;
  daysAgo: number;
}> = [
  {
    title: 'Sinners',
    author_name: 'Nadia Vance',
    rating: 5,
    headline: 'Blues electricity colliding with Southern Gothic terror',
    body: 'Ryan Coogler stages the juke joint like a living cathedral of American music. That single-take musical sequence spanning generations gave me literal chills before the midnight horror even kicks in.',
    likes_count: 84,
    critique_style: 'craft_focused',
    depth_score: 2.8,
    daysAgo: 1,
  },
  {
    title: 'One Battle After Another',
    author_name: 'Marcus Bell',
    rating: 5,
    headline: 'A breathless paranoid odyssey cut with razor precision',
    body: 'Paul Thomas Anderson balances manic political satire with genuine paternal tenderness. Shot on sweeping VistaVision frames that make every coastal highway feel electric.',
    likes_count: 67,
    critique_style: 'analytical',
    depth_score: 2.7,
    daysAgo: 2,
  },
  {
    title: 'Anora',
    author_name: 'Clara Lindqvist',
    rating: 5,
    headline: 'Screwball screw-tightening that breaks your heart in the snow',
    body: 'Mikey Madison is a live wire from the opening needle drop to the devastatingly quiet final car ride. Sean Baker turns a frantic Brighton Beach farce into an unforgettable study of class and dignity.',
    likes_count: 112,
    critique_style: 'analytical',
    depth_score: 2.9,
    daysAgo: 3,
  },
  {
    title: 'The Brutalist',
    author_name: 'Devon Reyes',
    rating: 5,
    headline: 'Monumental filmmaking built on concrete and longing',
    body: 'Rarely does a 215-minute film justify an intermission so completely. Daniel Blumberg’s brass score and Lol Crawley’s chiaroscuro photography feel carved directly into marble.',
    likes_count: 59,
    critique_style: 'craft_focused',
    depth_score: 2.8,
    daysAgo: 4,
  },
  {
    title: 'Dune: Part Two',
    author_name: 'Kenji Takahashi',
    rating: 5,
    headline: 'Operatic sci-fi scale that never loses its chilling warning',
    body: 'The Giedi Prime infrared arena sequence alone earns its place in cinema history. Villeneuve turns a hero’s journey into a tragic meditation on fanaticism with thunderous sound design.',
    likes_count: 143,
    critique_style: 'analytical',
    depth_score: 2.9,
    daysAgo: 5,
  },
  {
    title: 'Conclave',
    author_name: 'Eleanor Marsh',
    rating: 4,
    headline: 'Gossip, whispers, and crimson robes at peak thriller craft',
    body: 'Who knew papal balloting could play with the tension of a heist film? Ralph Fiennes carries every pause, sigh, and moral hesitation like a masterclass in understated acting.',
    likes_count: 71,
    critique_style: 'craft_focused',
    depth_score: 2.5,
    daysAgo: 6,
  },
  {
    title: 'Challengers',
    author_name: 'Theo Laurent',
    rating: 5,
    headline: 'Tennis scored like a sweaty, euphoric Berlin nightclub',
    body: 'Trent Reznor and Atticus Ross turn every volley into an adrenaline spike. Luca Guadagnino edits the final tiebreak with pure kinetic obsession.',
    likes_count: 96,
    critique_style: 'craft_focused',
    depth_score: 2.6,
    daysAgo: 7,
  },
  {
    title: 'The Substance',
    author_name: 'Soraia Mendes',
    rating: 4,
    headline: 'Neon body-horror satire pushed fearlessly past the edge',
    body: 'Coralie Fargeat refuses subtlety and wins because of it. Demi Moore gives the most fearless, blistering performance of her career.',
    contains_spoilers: true,
    likes_count: 88,
    critique_style: 'personal_reflection',
    depth_score: 2.4,
    daysAgo: 8,
  },
  {
    title: 'Nosferatu',
    author_name: 'Henrik Solberg',
    rating: 4,
    headline: 'Moonlit shadows thick enough to freeze your breath',
    body: 'Robert Eggers shoots every candlelit corridor like a haunted 19th-century etching. Lily-Rose Depp and Bill Skarsgård commit completely to the feverish gothic dread.',
    likes_count: 52,
    critique_style: 'craft_focused',
    depth_score: 2.6,
    daysAgo: 9,
  },
  {
    title: 'Flow',
    author_name: 'Mina Park',
    rating: 5,
    headline: 'Not a single word of dialogue, yet every frame speaks volumes',
    body: 'Gints Zilbalodis captures animal instinct, trust, and survival in a drowned world with painterly fluidity. One of the purest animated adventures in years.',
    likes_count: 63,
    critique_style: 'personal_reflection',
    depth_score: 2.7,
    daysAgo: 10,
  },
  {
    title: 'Parasite',
    author_name: 'Julian Mercer',
    rating: 5,
    headline: 'Architectural precision hiding a trapdoor underneath',
    body: 'Every staircase, window, and rainstorm serves Bong Joon-ho’s razor-sharp social blueprint. Still as funny, tense, and devastating on the fifth watch.',
    likes_count: 158,
    critique_style: 'analytical',
    depth_score: 3.0,
    daysAgo: 12,
  },
  {
    title: 'In the Mood for Love',
    author_name: 'Aiko Fujimoto',
    rating: 5,
    headline: 'Longing measured in noodle stairs, cigarette smoke, and slow motion',
    body: 'Christopher Doyle’s crimson frames and Shigeru Umebayashi’s waltz turn restraint into the most romantic grammar cinema has ever invented.',
    likes_count: 134,
    critique_style: 'personal_reflection',
    depth_score: 2.9,
    daysAgo: 14,
  },
];

export async function ensureSeededPg(): Promise<void> {
  if (seededComplete) return;
  if (!seedPromise) {
    seedPromise = (async () => {
      try {
        const [{ total }] = await db.select({ total: count() }).from(movies);
        if (total < CATALOG_MOVIES.length) {
          for (const g of GENRES) {
            await db
              .insert(genres)
              .values({ id: g.id, tmdbId: g.tmdb_id, name: g.name })
              .onConflictDoNothing();
          }

          for (let i = 0; i < CATALOG_MOVIES.length; i += 1) {
            const seed = CATALOG_MOVIES[i];
            const movieId = i + 1;
            const tmdbId = 50000 + movieId;
            const posterVal =
              seed.poster_path && /^https?:\/\//i.test(seed.poster_path)
                ? seed.poster_path
                : null;
            await db
              .insert(movies)
              .values({
                id: movieId,
                tmdbId,
                title: seed.title,
                releaseYear: seed.release_year,
                overview: seed.overview,
                posterPath: posterVal,
                director: seed.director,
                runtimeMin: seed.runtime_min,
                country: seed.country,
                motif: seed.motif,
                paletteJson: JSON.stringify(seed.palette),
                visualNote: seed.visual_note,
                popularity: seed.popularity,
                voteAvg: seed.vote_avg,
                voteCount: seed.vote_count,
              })
              .onConflictDoNothing();

            for (const gId of seed.genreIds) {
              await db
                .insert(movieGenres)
                .values({ movieId, genreId: gId })
                .onConflictDoNothing();
            }
          }
        }

        const [{ revTotal }] = await db
          .select({ revTotal: count() })
          .from(reviews);
        if (revTotal === 0) {
          const allTitles = STARTER_REVIEWS.map((s) => s.title);
          const matchedMovies = await db
            .select({ id: movies.id, title: movies.title })
            .from(movies)
            .where(inArray(movies.title, allTitles));
          const titleToId = new Map(
            matchedMovies.map((m) => [m.title.toLowerCase(), m.id])
          );

          for (const rev of STARTER_REVIEWS) {
            const movieId = titleToId.get(rev.title.toLowerCase());
            if (!movieId) continue;
            const createdAt = new Date(Date.now() - rev.daysAgo * 86400_000);
            await db.insert(reviews).values({
              movieId,
              userId: null,
              authorName: rev.author_name,
              rating: rev.rating,
              headline: rev.headline,
              body: rev.body,
              containsSpoilers: Boolean(rev.contains_spoilers),
              likesCount: rev.likes_count,
              aiSpoilerProb: rev.contains_spoilers ? 0.86 : 0.08,
              aiFlagged: false,
              aiModerationStatus: 'approved',
              aiCritiqueStyle: rev.critique_style,
              aiDepthScore: rev.depth_score,
              createdAt,
              updatedAt: createdAt,
            });
          }
        }

        seededComplete = true;
      } catch (err) {
        seedPromise = null;
        wrapDbError('Catalog seeding failed', err);
      }
    })();
  }
  await seedPromise;
}

function parsePalette(raw: string): [string, string, string] {
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length === 3) {
      return [String(parsed[0]), String(parsed[1]), String(parsed[2])];
    }
  } catch {
    // fallback
  }
  return ['#18181b', '#27272a', '#d97706'];
}

async function hydrateMovies(
  rows: Array<typeof movies.$inferSelect>,
  userId: number | null
): Promise<Movie[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);

  const [allGenresList, mgRows, userRatingRows] = await Promise.all([
    db.select().from(genres),
    db.select().from(movieGenres).where(inArray(movieGenres.movieId, ids)),
    userId
      ? db
          .select({ movieId: ratings.movieId, rating: ratings.rating })
          .from(ratings)
          .where(
            and(eq(ratings.userId, userId), inArray(ratings.movieId, ids))
          )
      : Promise.resolve([]),
  ]);

  const genreMap = new Map<number, Genre>();
  for (const g of allGenresList) {
    genreMap.set(g.id, { id: g.id, tmdb_id: g.tmdbId, name: g.name });
  }

  const movieGenreMap = new Map<number, Genre[]>();
  for (const link of mgRows) {
    const g = genreMap.get(link.genreId);
    if (!g) continue;
    const arr = movieGenreMap.get(link.movieId) ?? [];
    arr.push(g);
    movieGenreMap.set(link.movieId, arr);
  }

  const userRatingMap = new Map<number, number>();
  for (const r of userRatingRows) {
    userRatingMap.set(r.movieId, r.rating);
  }

  return rows.map((row) => {
    const mGenres = (movieGenreMap.get(row.id) ?? []).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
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
      palette: parsePalette(row.paletteJson),
      visual_note: row.visualNote,
      popularity: row.popularity,
      vote_avg: row.voteAvg,
      vote_count: row.voteCount,
      genres: mGenres,
      genreIds: mGenres.map((g) => g.id),
      user_rating: userRatingMap.get(row.id) ?? null,
    };
  });
}

function mapReviewRow(
  row: {
    id: number;
    movieId: number;
    userId: number | null;
    authorName: string;
    rating: number;
    headline: string;
    body: string;
    containsSpoilers: boolean;
    likesCount: number;
    aiSpoilerProb: number | null;
    aiFlagged: boolean;
    aiModerationStatus: string;
    aiCritiqueStyle: string | null;
    aiDepthScore: number | null;
    createdAt: Date;
    movieTitle?: string | null;
    movieYear?: number | null;
    movieDirector?: string | null;
  },
  likedSet: Set<number>,
  viewerUserId: number | null,
  viewerIsAdmin: boolean
): ReviewRecord {
  return {
    id: row.id,
    movie_id: row.movieId,
    movie_title: row.movieTitle ?? undefined,
    movie_year: row.movieYear ?? undefined,
    movie_director: row.movieDirector ?? undefined,
    user_id: row.userId,
    author_name: row.authorName,
    rating: row.rating,
    headline: row.headline,
    body: row.body,
    contains_spoilers: Boolean(row.containsSpoilers),
    likes_count: row.likesCount,
    liked_by_me: likedSet.has(row.id),
    can_delete:
      viewerIsAdmin || (viewerUserId !== null && row.userId === viewerUserId),
    ai_spoiler_prob: row.aiSpoilerProb,
    ai_flagged: Boolean(row.aiFlagged),
    ai_moderation_status:
      row.aiModerationStatus === 'flagged' ? 'flagged' : 'approved',
    ai_critique_style: row.aiCritiqueStyle,
    ai_depth_score: row.aiDepthScore,
    created_at: row.createdAt.toISOString(),
  };
}

export async function getMovieBasicForPoster(movieId: number): Promise<{
  id: number;
  title: string;
  release_year: number;
  poster_path: string | null;
} | null> {
  try {
    await ensureSeededPg();
    const [row] = await db
      .select({
        id: movies.id,
        title: movies.title,
        release_year: movies.releaseYear,
        poster_path: movies.posterPath,
      })
      .from(movies)
      .where(eq(movies.id, movieId))
      .limit(1);
    return row ?? null;
  } catch (err) {
    wrapDbError('Poster movie lookup failed', err);
  }
}

export async function saveResolvedPosterUrl(
  movieId: number,
  posterUrl: string
): Promise<void> {
  try {
    await db
      .update(movies)
      .set({ posterPath: posterUrl })
      .where(eq(movies.id, movieId));
  } catch (err) {
    console.error('Failed to persist resolved poster URL:', err);
  }
}

export async function getRatingsCountForUser(userId: number): Promise<number> {
  try {
    const [{ total }] = await db
      .select({ total: count() })
      .from(ratings)
      .where(eq(ratings.userId, userId));
    return total;
  } catch (err) {
    wrapDbError('Failed to count user ratings', err);
  }
}

function toUserAccount(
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

export async function getOrCreateFirebaseUser(
  uid: string,
  email: string,
  displayName: string
): Promise<UserAccount> {
  try {
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = displayName.trim() || cleanEmail.split('@')[0] || 'Member';
    const now = new Date();

    // First check if a password account already exists with this email so we link its uid cleanly
    const [existingByEmail] = await db
      .select()
      .from(users)
      .where(eq(users.email, cleanEmail))
      .limit(1);

    let saved: typeof users.$inferSelect;
    if (existingByEmail && !existingByEmail.uid) {
      const [updated] = await db
        .update(users)
        .set({
          uid,
          displayName: existingByEmail.displayName || cleanName,
          emailVerifiedAt: existingByEmail.emailVerifiedAt ?? now,
          deletedAt: null,
        })
        .where(eq(users.id, existingByEmail.id))
        .returning();
      saved = updated;
    } else {
      const [upserted] = await db
        .insert(users)
        .values({
          uid,
          email: cleanEmail,
          displayName: cleanName,
          role: 'member',
          emailVerifiedAt: now,
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: {
            email: cleanEmail,
            displayName: cleanName,
            emailVerifiedAt: now,
            deletedAt: null,
          },
        })
        .returning();
      saved = upserted;
    }

    const rCount = await getRatingsCountForUser(saved.id);
    return toUserAccount(saved, rCount);
  } catch (err) {
    wrapDbError('Firebase user sync failed', err);
  }
}

export async function findUserByEmailPg(email: string) {
  try {
    const [row] = await db
      .select()
      .from(users)
      .where(
        and(eq(users.email, email.trim().toLowerCase()), isNull(users.deletedAt))
      )
      .limit(1);
    return row ?? null;
  } catch (err) {
    wrapDbError('User email lookup failed', err);
  }
}

export async function createPasswordUserPg(params: {
  email: string;
  displayName: string;
  passwordHash: string;
}): Promise<UserAccount> {
  try {
    const [created] = await db
      .insert(users)
      .values({
        email: params.email.trim().toLowerCase(),
        displayName: params.displayName.trim(),
        role: 'member',
        passwordHash: params.passwordHash,
      })
      .returning();
    return toUserAccount(created, 0);
  } catch (err) {
    wrapDbError('User registration failed', err);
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
  } catch (err) {
    wrapDbError('Session creation failed', err);
  }
}

export async function resolveSessionByHashPg(tokenHash: string): Promise<{
  user: UserAccount;
  csrfToken: string;
  tokenHash: string;
} | null> {
  try {
    const now = Date.now();
    const rows = await db
      .select({
        session: sessions,
        user: users,
      })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(and(eq(sessions.tokenHash, tokenHash), isNull(users.deletedAt)))
      .limit(1);

    const match = rows[0];
    if (!match) return null;
    if (match.session.expiresAt < now) {
      await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
      return null;
    }

    const rCount = await getRatingsCountForUser(match.user.id);
    return {
      user: toUserAccount(match.user, rCount),
      csrfToken: match.session.csrfToken,
      tokenHash: match.session.tokenHash,
    };
  } catch (err) {
    wrapDbError('Session resolution failed', err);
  }
}

export async function deleteSessionByHashPg(tokenHash: string): Promise<void> {
  try {
    await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
  } catch (err) {
    wrapDbError('Session deletion failed', err);
  }
}

export async function isLoginRateLimitedPg(
  email: string,
  ip: string,
  windowStart: number
): Promise<boolean> {
  try {
    const [{ total }] = await db
      .select({ total: count() })
      .from(loginAttempts)
      .where(
        and(
          eq(loginAttempts.email, email),
          eq(loginAttempts.ip, ip),
          gte(loginAttempts.attemptedAt, windowStart)
        )
      );
    return total >= 8;
  } catch (err) {
    wrapDbError('Login rate limit check failed', err);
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
  } catch (err) {
    wrapDbError('Failed login record failed', err);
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
  } catch (err) {
    wrapDbError('Clear failed logins failed', err);
  }
}

export async function markEmailVerifiedPg(
  userId: number
): Promise<UserAccount | null> {
  try {
    const [updated] = await db
      .update(users)
      .set({ emailVerifiedAt: new Date() })
      .where(and(eq(users.id, userId), isNull(users.deletedAt)))
      .returning();
    if (!updated) return null;
    const rCount = await getRatingsCountForUser(updated.id);
    return toUserAccount(updated, rCount);
  } catch (err) {
    wrapDbError('Email verification update failed', err);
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
  } catch (err) {
    wrapDbError('Password reset token creation failed', err);
  }
}

export async function consumePasswordResetPg(
  tokenHash: string,
  newPasswordHash: string
): Promise<boolean> {
  try {
    const now = Date.now();
    const [reset] = await db
      .select()
      .from(passwordResets)
      .where(eq(passwordResets.tokenHash, tokenHash))
      .limit(1);
    if (!reset || reset.usedAt !== null || reset.expiresAt < now) {
      return false;
    }

    await db
      .update(passwordResets)
      .set({ usedAt: now })
      .where(eq(passwordResets.id, reset.id));
    await db
      .update(users)
      .set({ passwordHash: newPasswordHash })
      .where(eq(users.id, reset.userId));
    await db.delete(sessions).where(eq(sessions.userId, reset.userId));
    return true;
  } catch (err) {
    wrapDbError('Password reset consumption failed', err);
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
    await ensureSeededPg();
    const perPage = 24;
    const conditions = [];

    if (params.q) {
      const pattern = `%${params.q}%`;
      conditions.push(
        or(
          ilike(movies.title, pattern),
          ilike(movies.director, pattern),
          ilike(movies.overview, pattern),
          ilike(movies.country, pattern)
        )
      );
    }
    if (params.director) {
      conditions.push(eq(movies.director, params.director));
    }
    if (params.year) {
      conditions.push(eq(movies.releaseYear, params.year));
    }
    if (params.decade) {
      conditions.push(
        and(
          gte(movies.releaseYear, params.decade),
          lte(movies.releaseYear, params.decade + 9)
        )
      );
    }
    if (params.genreId) {
      const matchingLinks = await db
        .select({ movieId: movieGenres.movieId })
        .from(movieGenres)
        .where(eq(movieGenres.genreId, params.genreId));
      const matchingIds = matchingLinks.map((l) => l.movieId);
      if (matchingIds.length === 0) {
        const [allGenresList, directorRows, yearRows] = await Promise.all([
          db.select().from(genres).orderBy(asc(genres.name)),
          db
            .select({ name: movies.director, cnt: count() })
            .from(movies)
            .groupBy(movies.director)
            .orderBy(asc(movies.director)),
          db
            .selectDistinct({ year: movies.releaseYear })
            .from(movies)
            .orderBy(desc(movies.releaseYear)),
        ]);
        return {
          movies: [],
          total: 0,
          page: 1,
          perPage,
          totalPages: 1,
          genres: allGenresList.map((g) => ({
            id: g.id,
            tmdb_id: g.tmdbId,
            name: g.name,
          })),
          directors: directorRows.map((d) => ({ name: d.name, count: d.cnt })),
          years: yearRows.map((y) => y.year),
        };
      }
      conditions.push(inArray(movies.id, matchingIds));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    let orderByCols;
    switch (params.sort) {
      case 'rating':
        orderByCols = [desc(movies.voteAvg), desc(movies.voteCount)];
        break;
      case 'newest':
        orderByCols = [desc(movies.releaseYear), desc(movies.popularity)];
        break;
      case 'oldest':
        orderByCols = [asc(movies.releaseYear), desc(movies.voteAvg)];
        break;
      case 'title':
        orderByCols = [asc(movies.title)];
        break;
      default:
        orderByCols = [desc(movies.popularity), desc(movies.voteAvg)];
        break;
    }

    const [{ total }] = await db
      .select({ total: count() })
      .from(movies)
      .where(whereClause);

    const totalPages = Math.max(1, Math.ceil(total / perPage));
    const safePage = Math.min(Math.max(1, params.page), totalPages);
    const offset = (safePage - 1) * perPage;

    const [pageRows, allGenresList, directorRows, yearRows] = await Promise.all(
      [
        db
          .select()
          .from(movies)
          .where(whereClause)
          .orderBy(...orderByCols)
          .limit(perPage)
          .offset(offset),
        db.select().from(genres).orderBy(asc(genres.name)),
        db
          .select({ name: movies.director, cnt: count() })
          .from(movies)
          .groupBy(movies.director)
          .orderBy(asc(movies.director)),
        db
          .selectDistinct({ year: movies.releaseYear })
          .from(movies)
          .orderBy(desc(movies.releaseYear)),
      ]
    );

    const hydrated = await hydrateMovies(pageRows, params.userId);

    const directors: DirectorSummary[] = directorRows.map((d) => ({
      name: d.name,
      count: d.cnt,
    }));

    return {
      movies: hydrated,
      total,
      page: safePage,
      perPage,
      totalPages,
      genres: allGenresList.map((g) => ({
        id: g.id,
        tmdb_id: g.tmdbId,
        name: g.name,
      })),
      directors,
      years: yearRows.map((y) => y.year),
    };
  } catch (err) {
    wrapDbError('Catalogue query failed', err);
  }
}

export async function getDiscoverDataPg(
  userId: number | null,
  voterKey: string | null
): Promise<DiscoverPayload> {
  try {
    await ensureSeededPg();

    const [trendingRows, newReleaseRows, topRatedRows] = await Promise.all([
      db
        .select()
        .from(movies)
        .orderBy(desc(movies.popularity), desc(movies.releaseYear))
        .limit(12),
      db
        .select()
        .from(movies)
        .where(gte(movies.releaseYear, 2024))
        .orderBy(desc(movies.releaseYear), desc(movies.popularity))
        .limit(12),
      db
        .select()
        .from(movies)
        .orderBy(desc(movies.voteAvg), desc(movies.voteCount))
        .limit(12),
    ]);

    const [trending, newReleases, topRated, recentReviews] = await Promise.all([
      hydrateMovies(trendingRows, userId),
      hydrateMovies(newReleaseRows, userId),
      hydrateMovies(topRatedRows, userId),
      listReviewsPg({
        sort: 'popular',
        limit: 6,
        viewerUserId: userId,
        viewerIsAdmin: false,
        voterKey,
      }),
    ]);

    return { trending, newReleases, topRated, recentReviews };
  } catch (err) {
    wrapDbError('Discover feed query failed', err);
  }
}

export async function listReviewsPg(params: {
  movieId?: number | null;
  sort?: string;
  limit?: number;
  moderationFilter?: 'all' | 'flagged' | 'spoiler';
  viewerUserId: number | null;
  viewerIsAdmin: boolean;
  voterKey: string | null;
}): Promise<ReviewRecord[]> {
  try {
    await ensureSeededPg();
    const limitVal = Math.min(Math.max(1, params.limit ?? 40), 120);
    const conditions = [];

    if (params.movieId) {
      conditions.push(eq(reviews.movieId, params.movieId));
    }
    if (params.sort === 'new-releases') {
      conditions.push(gte(movies.releaseYear, 2024));
    }
    if (params.moderationFilter === 'flagged') {
      conditions.push(eq(reviews.aiModerationStatus, 'flagged'));
    } else if (params.moderationFilter === 'spoiler') {
      conditions.push(eq(reviews.containsSpoilers, true));
    }

    let orderCols;
    switch (params.sort) {
      case 'popular':
        orderCols = [desc(reviews.likesCount), desc(reviews.createdAt)];
        break;
      case 'highest':
        orderCols = [desc(reviews.rating), desc(reviews.likesCount)];
        break;
      case 'insightful':
        orderCols = [
          sql`${reviews.aiDepthScore} DESC NULLS LAST`,
          desc(reviews.likesCount),
          desc(reviews.createdAt),
        ];
        break;
      case 'new-releases':
        orderCols = [desc(movies.releaseYear), desc(reviews.createdAt)];
        break;
      default:
        orderCols = [desc(reviews.createdAt), desc(reviews.id)];
        break;
    }

    const rows = await db
      .select({
        id: reviews.id,
        movieId: reviews.movieId,
        userId: reviews.userId,
        authorName: reviews.authorName,
        rating: reviews.rating,
        headline: reviews.headline,
        body: reviews.body,
        containsSpoilers: reviews.containsSpoilers,
        likesCount: reviews.likesCount,
        aiSpoilerProb: reviews.aiSpoilerProb,
        aiFlagged: reviews.aiFlagged,
        aiModerationStatus: reviews.aiModerationStatus,
        aiCritiqueStyle: reviews.aiCritiqueStyle,
        aiDepthScore: reviews.aiDepthScore,
        createdAt: reviews.createdAt,
        movieTitle: movies.title,
        movieYear: movies.releaseYear,
        movieDirector: movies.director,
      })
      .from(reviews)
      .innerJoin(movies, eq(reviews.movieId, movies.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(...orderCols)
      .limit(limitVal);

    const likedSet = new Set<number>();
    if (params.voterKey && rows.length > 0) {
      const reviewIds = rows.map((r) => r.id);
      const likes = await db
        .select({ reviewId: reviewLikes.reviewId })
        .from(reviewLikes)
        .where(
          and(
            eq(reviewLikes.voterKey, params.voterKey),
            inArray(reviewLikes.reviewId, reviewIds)
          )
        );
      for (const l of likes) likedSet.add(l.reviewId);
    }

    return rows.map((r) =>
      mapReviewRow(r, likedSet, params.viewerUserId, params.viewerIsAdmin)
    );
  } catch (err) {
    wrapDbError('Reviews query failed', err);
  }
}

export async function createMovieReviewPg(params: {
  movieId: number;
  userId: number | null;
  authorName: string;
  rating: number;
  headline: string;
  body: string;
  containsSpoilers: boolean;
  aiSpoilerProb?: number | null;
  aiFlagged?: boolean;
  aiModerationStatus?: 'approved' | 'flagged';
  aiCritiqueStyle?: string | null;
  aiDepthScore?: number | null;
}): Promise<{ found: boolean; review?: ReviewRecord }> {
  try {
    await ensureSeededPg();
    const [film] = await db
      .select({
        id: movies.id,
        title: movies.title,
        releaseYear: movies.releaseYear,
        director: movies.director,
      })
      .from(movies)
      .where(eq(movies.id, params.movieId))
      .limit(1);

    if (!film) return { found: false };

    const [inserted] = await db
      .insert(reviews)
      .values({
        movieId: params.movieId,
        userId: params.userId,
        authorName: params.authorName,
        rating: params.rating,
        headline: params.headline,
        body: params.body,
        containsSpoilers: params.containsSpoilers,
        likesCount: 0,
        aiSpoilerProb: params.aiSpoilerProb ?? null,
        aiFlagged: Boolean(params.aiFlagged),
        aiModerationStatus: params.aiModerationStatus ?? 'approved',
        aiCritiqueStyle: params.aiCritiqueStyle ?? null,
        aiDepthScore: params.aiDepthScore ?? null,
      })
      .returning();

    if (params.userId) {
      await db
        .insert(ratings)
        .values({
          userId: params.userId,
          movieId: params.movieId,
          rating: params.rating,
        })
        .onConflictDoUpdate({
          target: [ratings.userId, ratings.movieId],
          set: { rating: params.rating, ratedAt: new Date() },
        });
    }

    return {
      found: true,
      review: mapReviewRow(
        {
          ...inserted,
          movieTitle: film.title,
          movieYear: film.releaseYear,
          movieDirector: film.director,
        },
        new Set<number>(),
        params.userId,
        false
      ),
    };
  } catch (err) {
    wrapDbError('Review creation failed', err);
  }
}

export async function toggleReviewLikePg(
  reviewId: number,
  voterKey: string
): Promise<{ found: boolean; liked?: boolean; likes_count?: number }> {
  try {
    await ensureSeededPg();
    const [existingReview] = await db
      .select({ id: reviews.id, likesCount: reviews.likesCount })
      .from(reviews)
      .where(eq(reviews.id, reviewId))
      .limit(1);

    if (!existingReview) return { found: false };

    const [existingLike] = await db
      .select()
      .from(reviewLikes)
      .where(
        and(
          eq(reviewLikes.reviewId, reviewId),
          eq(reviewLikes.voterKey, voterKey)
        )
      )
      .limit(1);

    let liked = false;
    let nextLikes = existingReview.likesCount;

    if (existingLike) {
      await db
        .delete(reviewLikes)
        .where(
          and(
            eq(reviewLikes.reviewId, reviewId),
            eq(reviewLikes.voterKey, voterKey)
          )
        );
      nextLikes = Math.max(0, existingReview.likesCount - 1);
      liked = false;
    } else {
      await db.insert(reviewLikes).values({ reviewId, voterKey });
      nextLikes = existingReview.likesCount + 1;
      liked = true;
    }

    await db
      .update(reviews)
      .set({ likesCount: nextLikes })
      .where(eq(reviews.id, reviewId));

    return { found: true, liked, likes_count: nextLikes };
  } catch (err) {
    wrapDbError('Review like toggle failed', err);
  }
}

export async function approveReviewByAdminPg(
  reviewId: number
): Promise<boolean> {
  try {
    const updated = await db
      .update(reviews)
      .set({
        aiFlagged: false,
        aiModerationStatus: 'approved',
        updatedAt: new Date(),
      })
      .where(eq(reviews.id, reviewId))
      .returning({ id: reviews.id });
    return updated.length > 0;
  } catch (err) {
    wrapDbError('Admin review approval failed', err);
  }
}

export async function deleteReviewPg(
  reviewId: number,
  actorUserId: number,
  actorIsAdmin: boolean
): Promise<{ deleted: boolean; reason?: string }> {
  try {
    const [rev] = await db
      .select({ id: reviews.id, userId: reviews.userId })
      .from(reviews)
      .where(eq(reviews.id, reviewId))
      .limit(1);

    if (!rev) return { deleted: false, reason: 'Review not found.' };
    if (!actorIsAdmin && rev.userId !== actorUserId) {
      return {
        deleted: false,
        reason: 'You may only delete reviews that you authored.',
      };
    }

    await db.delete(reviews).where(eq(reviews.id, reviewId));
    return { deleted: true };
  } catch (err) {
    wrapDbError('Review deletion failed', err);
  }
}

export async function getCachedFilmLiveBriefPg(
  movieId: number
): Promise<LiveFilmBrief | null> {
  try {
    const [row] = await db
      .select()
      .from(filmLiveBriefs)
      .where(eq(filmLiveBriefs.movieId, movieId))
      .limit(1);
    if (!row) return null;
    let sources: GroundingSource[] = [];
    try {
      const parsed = JSON.parse(row.sourcesJson);
      if (Array.isArray(parsed)) sources = parsed;
    } catch {
      sources = [];
    }
    return {
      movie_id: row.movieId,
      brief_text: row.briefText,
      sources,
      updated_at: row.updatedAt.toISOString(),
      cached: true,
    };
  } catch (err) {
    wrapDbError('Cached live brief lookup failed', err);
  }
}

export async function saveFilmLiveBriefPg(
  movieId: number,
  briefText: string,
  sources: GroundingSource[]
): Promise<LiveFilmBrief> {
  try {
    const now = new Date();
    const sourcesJson = JSON.stringify(sources);
    await db
      .insert(filmLiveBriefs)
      .values({
        movieId,
        briefText,
        sourcesJson,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: filmLiveBriefs.movieId,
        set: { briefText, sourcesJson, updatedAt: now },
      });

    return {
      movie_id: movieId,
      brief_text: briefText,
      sources,
      updated_at: now.toISOString(),
      cached: false,
    };
  } catch (err) {
    wrapDbError('Save live brief failed', err);
  }
}

export async function getMovieDetailPg(
  movieId: number,
  userId: number | null,
  voterKey: string | null = null,
  viewerIsAdmin = false
): Promise<MovieDetail | null> {
  try {
    await ensureSeededPg();
    const [row] = await db
      .select()
      .from(movies)
      .where(eq(movies.id, movieId))
      .limit(1);
    if (!row) return null;

    const [hydratedMovie] = await hydrateMovies([row], userId);

    const [statsRow] = await db
      .select({
        avgRating: sql<number | null>`AVG(${ratings.rating})::double precision`,
        cnt: count(),
      })
      .from(ratings)
      .where(eq(ratings.movieId, movieId));

    let relatedRows: Array<typeof movies.$inferSelect> = [];
    if (hydratedMovie.genreIds.length > 0) {
      const linkedIds = await db
        .selectDistinct({ movieId: movieGenres.movieId })
        .from(movieGenres)
        .where(inArray(movieGenres.genreId, hydratedMovie.genreIds));
      const candidateIds = linkedIds
        .map((l) => l.movieId)
        .filter((id) => id !== movieId);
      if (candidateIds.length > 0) {
        relatedRows = await db
          .select()
          .from(movies)
          .where(inArray(movies.id, candidateIds))
          .orderBy(desc(movies.voteAvg), desc(movies.popularity))
          .limit(6);
      }
    }

    const [related, movieReviews] = await Promise.all([
      hydrateMovies(relatedRows, userId),
      listReviewsPg({
        movieId,
        sort: 'popular',
        limit: 40,
        viewerUserId: userId,
        viewerIsAdmin,
        voterKey,
      }),
    ]);

    return {
      ...hydratedMovie,
      community_avg:
        statsRow && statsRow.avgRating !== null
          ? Number(Number(statsRow.avgRating).toFixed(2))
          : null,
      community_count: statsRow?.cnt ?? 0,
      related,
      reviews: movieReviews,
    };
  } catch (err) {
    wrapDbError('Movie detail query failed', err);
  }
}

export async function upsertRatingPg(
  userId: number,
  movieId: number,
  rating: number
): Promise<{
  found: boolean;
  community_avg?: number | null;
  community_count?: number;
}> {
  try {
    await ensureSeededPg();
    const [exists] = await db
      .select({ id: movies.id })
      .from(movies)
      .where(eq(movies.id, movieId))
      .limit(1);
    if (!exists) return { found: false };

    await db
      .insert(ratings)
      .values({ userId, movieId, rating })
      .onConflictDoUpdate({
        target: [ratings.userId, ratings.movieId],
        set: { rating, ratedAt: new Date() },
      });

    const [stats] = await db
      .select({
        avgRating: sql<number | null>`AVG(${ratings.rating})::double precision`,
        cnt: count(),
      })
      .from(ratings)
      .where(eq(ratings.movieId, movieId));

    return {
      found: true,
      community_avg:
        stats && stats.avgRating !== null
          ? Number(Number(stats.avgRating).toFixed(2))
          : null,
      community_count: stats?.cnt ?? 0,
    };
  } catch (err) {
    wrapDbError('Rating upsert failed', err);
  }
}

export async function deleteRatingPg(
  userId: number,
  movieId: number
): Promise<void> {
  try {
    await db
      .delete(ratings)
      .where(and(eq(ratings.userId, userId), eq(ratings.movieId, movieId)));
  } catch (err) {
    wrapDbError('Rating delete failed', err);
  }
}

export async function getUserRatingsPg(userId: number) {
  try {
    await ensureSeededPg();
    const rows = await db
      .select({
        rating: ratings.rating,
        ratedAt: ratings.ratedAt,
        movie: movies,
      })
      .from(ratings)
      .innerJoin(movies, eq(ratings.movieId, movies.id))
      .where(eq(ratings.userId, userId))
      .orderBy(desc(ratings.ratedAt));

    const hydrated = await hydrateMovies(
      rows.map((r) => r.movie),
      userId
    );
    const byId = new Map(hydrated.map((m) => [m.id, m]));

    return rows.map((r) => ({
      movie_id: r.movie.id,
      rating: r.rating,
      rated_at: r.ratedAt.toISOString(),
      movie: byId.get(r.movie.id)!,
    }));
  } catch (err) {
    wrapDbError('User ratings query failed', err);
  }
}

export async function getRecommendationsDataPg(userId: number | null) {
  try {
    await ensureSeededPg();
    const [allMovieRows, allGenresList, userRatingRows] = await Promise.all([
      db
        .select()
        .from(movies)
        .orderBy(desc(movies.popularity), desc(movies.voteAvg)),
      db.select().from(genres).orderBy(asc(genres.name)),
      userId
        ? db
            .select({ movieId: ratings.movieId, rating: ratings.rating })
            .from(ratings)
            .where(eq(ratings.userId, userId))
        : Promise.resolve([]),
    ]);

    const hydrated = await hydrateMovies(allMovieRows, userId);
    const byId = new Map(hydrated.map((m) => [m.id, m]));

    const ratedMovies = userRatingRows
      .map((r) => {
        const m = byId.get(r.movieId);
        if (!m) return null;
        return {
          movie_id: r.movieId,
          rating: r.rating,
          genreIds: m.genreIds,
        };
      })
      .filter(
        (x): x is { movie_id: number; rating: number; genreIds: number[] } =>
          x !== null
      );

    const avgAll =
      hydrated.length > 0
        ? hydrated.reduce((acc, m) => acc + m.vote_avg, 0) / hydrated.length
        : 7.8;

    return {
      candidates: hydrated,
      ratedMovies,
      globalMean: Number(avgAll.toFixed(2)),
      genres: allGenresList.map((g) => ({
        id: g.id,
        tmdb_id: g.tmdbId,
        name: g.name,
      })),
      authenticated: Boolean(userId),
    };
  } catch (err) {
    wrapDbError('Recommendations data query failed', err);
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
      .limit(60);

    return rows.map((row) => {
      let sources: GroundingSource[] = [];
      if (row.sourcesJson) {
        try {
          const parsed = JSON.parse(row.sourcesJson);
          if (Array.isArray(parsed)) sources = parsed;
        } catch {
          sources = [];
        }
      }
      return {
        id: String(row.id),
        role: row.role === 'user' ? 'user' : 'model',
        content: row.content,
        sources,
        createdAt: row.createdAt.toISOString(),
      };
    });
  } catch (err) {
    wrapDbError('Chat history query failed', err);
  }
}

export async function saveChatExchangePg(
  userId: number,
  userMessage: string,
  modelReply: string,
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
        content: modelReply,
        sourcesJson: sources.length > 0 ? JSON.stringify(sources) : null,
      },
    ]);
  } catch (err) {
    wrapDbError('Chat exchange save failed', err);
  }
}

export async function clearChatHistoryPg(userId: number): Promise<void> {
  try {
    await db.delete(chatMessages).where(eq(chatMessages.userId, userId));
  } catch (err) {
    wrapDbError('Clear chat history failed', err);
  }
}

export async function getExportDataPg(user: UserAccount) {
  try {
    const [userRatings, userChats] = await Promise.all([
      getUserRatingsPg(user.id),
      getChatHistoryPg(user.id),
    ]);
    return {
      exported_at: new Date().toISOString(),
      account: {
        email: user.email,
        display_name: user.display_name,
        created_at: user.created_at,
        auth_provider: user.auth_provider,
      },
      ratings: userRatings.map((r) => ({
        movie_id: r.movie_id,
        title: r.movie.title,
        director: r.movie.director,
        release_year: r.movie.release_year,
        rating: r.rating,
        rated_at: r.rated_at,
      })),
      concierge_history: userChats,
    };
  } catch (err) {
    wrapDbError('Personal data export failed', err);
  }
}

export async function deleteUserAccountPg(
  userId: number,
  email: string
): Promise<void> {
  try {
    await db.delete(sessions).where(eq(sessions.userId, userId));
    await db.delete(loginAttempts).where(eq(loginAttempts.email, email));
    await db.delete(users).where(eq(users.id, userId));
  } catch (err) {
    wrapDbError('User account deletion failed', err);
  }
}

// -----------------------------------------------------------------------------
// Administrator Repository Functions
// -----------------------------------------------------------------------------

export async function hasAnyAdminUserPg(): Promise<boolean> {
  try {
    const [{ total }] = await db
      .select({ total: count() })
      .from(users)
      .where(and(eq(users.role, 'admin'), isNull(users.deletedAt)));
    return total > 0;
  } catch (err) {
    wrapDbError('Admin existence check failed', err);
  }
}

export async function bootstrapAdminUserPg(
  username: string,
  passwordHash: string
): Promise<UserAccount | null> {
  try {
    if (await hasAnyAdminUserPg()) return null;
    const clean = username.trim().toLowerCase();
    const [existing] = await db
      .select()
      .from(users)
      .where(eq(users.email, clean))
      .limit(1);

    let saved: typeof users.$inferSelect;
    if (existing) {
      const [updated] = await db
        .update(users)
        .set({
          role: 'admin',
          passwordHash,
          displayName: 'Archive Administrator',
          emailVerifiedAt: new Date(),
          deletedAt: null,
        })
        .where(eq(users.id, existing.id))
        .returning();
      saved = updated;
    } else {
      const [created] = await db
        .insert(users)
        .values({
          email: clean,
          displayName: 'Archive Administrator',
          role: 'admin',
          passwordHash,
          emailVerifiedAt: new Date(),
        })
        .returning();
      saved = created;
    }
    return toUserAccount(saved, 0);
  } catch (err) {
    wrapDbError('Admin bootstrap failed', err);
  }
}

export async function findAdminUserByEmailPg(username: string): Promise<{
  user: UserAccount;
  passwordHash: string | null;
} | null> {
  try {
    const [row] = await db
      .select()
      .from(users)
      .where(
        and(
          eq(users.email, username.trim().toLowerCase()),
          eq(users.role, 'admin'),
          isNull(users.deletedAt)
        )
      )
      .limit(1);
    if (!row) return null;
    const rCount = await getRatingsCountForUser(row.id);
    return {
      user: toUserAccount(row, rCount),
      passwordHash: row.passwordHash,
    };
  } catch (err) {
    wrapDbError('Admin lookup failed', err);
  }
}

export async function ensureEnvAdminUserPg(
  username: string
): Promise<UserAccount> {
  try {
    const clean = username.trim().toLowerCase();
    const [existing] = await db
      .select()
      .from(users)
      .where(eq(users.email, clean))
      .limit(1);
    if (existing) {
      const [updated] = await db
        .update(users)
        .set({ role: 'admin', deletedAt: null })
        .where(eq(users.id, existing.id))
        .returning();
      const rCount = await getRatingsCountForUser(updated.id);
      return toUserAccount(updated, rCount);
    }

    const [created] = await db
      .insert(users)
      .values({
        email: clean,
        displayName: 'Archive Administrator',
        role: 'admin',
        emailVerifiedAt: new Date(),
      })
      .returning();
    return toUserAccount(created, 0);
  } catch (err) {
    wrapDbError('Env admin provisioning failed', err);
  }
}

export async function updateAdminPasswordPg(
  adminUserId: number,
  newPasswordHash: string
): Promise<void> {
  try {
    await db
      .update(users)
      .set({ passwordHash: newPasswordHash })
      .where(eq(users.id, adminUserId));
    await db.delete(sessions).where(eq(sessions.userId, adminUserId));
  } catch (err) {
    wrapDbError('Admin password rotation failed', err);
  }
}

export async function getAdminOverviewPg(): Promise<AdminOverviewResponse> {
  try {
    await ensureSeededPg();
    const [
      [movieCountRow],
      [directorCountRow],
      [genreCountRow],
      [userCountRow],
      [ratingStatsRow],
      [reviewCountRow],
      [chatCountRow],
      genreBreakdownRows,
      recentRatingsList,
      allGenresList,
    ] = await Promise.all([
      db.select({ cnt: count() }).from(movies),
      db
        .select({
          cnt: sql<number>`COUNT(DISTINCT ${movies.director})::integer`,
        })
        .from(movies),
      db.select({ cnt: count() }).from(genres),
      db
        .select({ cnt: count() })
        .from(users)
        .where(isNull(users.deletedAt)),
      db
        .select({
          cnt: count(),
          avgRating: sql<number | null>`AVG(${ratings.rating})::double precision`,
        })
        .from(ratings),
      db.select({ cnt: count() }).from(reviews),
      db.select({ cnt: count() }).from(chatMessages),
      db
        .select({
          id: genres.id,
          name: genres.name,
          cnt: count(movieGenres.movieId),
        })
        .from(genres)
        .leftJoin(movieGenres, eq(genres.id, movieGenres.genreId))
        .groupBy(genres.id, genres.name)
        .orderBy(desc(count(movieGenres.movieId)), asc(genres.name)),
      listAdminRatingsPg(15),
      db.select().from(genres).orderBy(asc(genres.name)),
    ]);

    return {
      metrics: {
        moviesCount: movieCountRow?.cnt ?? 0,
        directorsCount: directorCountRow?.cnt ?? 0,
        genresCount: genreCountRow?.cnt ?? 0,
        usersCount: userCountRow?.cnt ?? 0,
        ratingsCount: ratingStatsRow?.cnt ?? 0,
        reviewsCount: reviewCountRow?.cnt ?? 0,
        chatMessagesCount: chatCountRow?.cnt ?? 0,
        averageRating:
          ratingStatsRow && ratingStatsRow.avgRating !== null
            ? Number(Number(ratingStatsRow.avgRating).toFixed(2))
            : null,
      },
      genreBreakdown: genreBreakdownRows.map((g) => ({
        id: g.id,
        name: g.name,
        count: g.cnt,
      })),
      recentRatings: recentRatingsList,
      genres: allGenresList.map((g) => ({
        id: g.id,
        tmdb_id: g.tmdbId,
        name: g.name,
      })),
    };
  } catch (err) {
    wrapDbError('Admin overview query failed', err);
  }
}

export async function listAdminUsersPg(): Promise<AdminUserRecord[]> {
  try {
    const rows = await db
      .select({
        user: users,
        ratingsCount: count(ratings.movieId),
      })
      .from(users)
      .leftJoin(ratings, eq(users.id, ratings.userId))
      .where(isNull(users.deletedAt))
      .groupBy(users.id)
      .orderBy(desc(users.createdAt));

    return rows.map((r) => ({
      id: r.user.id,
      email: r.user.email,
      display_name: r.user.displayName,
      role: r.user.role === 'admin' ? 'admin' : 'member',
      auth_provider: r.user.uid ? 'google' : 'password',
      email_verified: Boolean(r.user.emailVerifiedAt),
      ratings_count: r.ratingsCount,
      created_at: r.user.createdAt.toISOString(),
    }));
  } catch (err) {
    wrapDbError('Admin users list failed', err);
  }
}

export async function deleteMemberByAdminPg(
  targetId: number,
  actorId: number
): Promise<{ deleted: boolean; reason?: string }> {
  try {
    if (targetId === actorId) {
      return {
        deleted: false,
        reason: 'You cannot delete your own administrator account.',
      };
    }
    const [target] = await db
      .select()
      .from(users)
      .where(eq(users.id, targetId))
      .limit(1);
    if (!target) return { deleted: false, reason: 'Account not found.' };
    if (target.role === 'admin') {
      return {
        deleted: false,
        reason: 'Administrator accounts cannot be removed from this directory.',
      };
    }

    await db.delete(sessions).where(eq(sessions.userId, targetId));
    await db.delete(users).where(eq(users.id, targetId));
    return { deleted: true };
  } catch (err) {
    wrapDbError('Admin user delete failed', err);
  }
}

export async function listAdminRatingsPg(
  limitVal = 100
): Promise<AdminRatingRecord[]> {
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
      .limit(limitVal);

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
  } catch (err) {
    wrapDbError('Admin ratings list failed', err);
  }
}

export async function deleteRatingByAdminPg(
  userId: number,
  movieId: number
): Promise<void> {
  try {
    await db
      .delete(ratings)
      .where(and(eq(ratings.userId, userId), eq(ratings.movieId, movieId)));
  } catch (err) {
    wrapDbError('Admin rating delete failed', err);
  }
}

export async function createMovieByAdminPg(
  payload: ValidatedAdminMovie & { popularity?: number }
): Promise<Movie> {
  try {
    await ensureSeededPg();
    const [maxRow] = await db
      .select({
        maxId: sql<number>`COALESCE(MAX(${movies.id}), 0)::integer`,
        maxTmdb: sql<number>`COALESCE(MAX(${movies.tmdbId}), 50000)::integer`,
      })
      .from(movies);

    const nextId = (maxRow?.maxId ?? 0) + 1;
    const nextTmdbId = (maxRow?.maxTmdb ?? 50000) + 1;

    const [created] = await db
      .insert(movies)
      .values({
        id: nextId,
        tmdbId: nextTmdbId,
        title: payload.title,
        releaseYear: payload.release_year,
        overview: payload.overview,
        posterPath: payload.poster_path ?? null,
        director: payload.director,
        runtimeMin: payload.runtime_min,
        country: payload.country,
        motif: payload.motif,
        paletteJson: JSON.stringify(['#18181b', '#27272a', '#d97706']),
        visualNote: payload.visual_note,
        popularity: payload.popularity ?? 92,
        voteAvg: payload.vote_avg,
        voteCount: 250,
      })
      .returning();

    for (const gId of payload.genreIds) {
      await db
        .insert(movieGenres)
        .values({ movieId: nextId, genreId: gId })
        .onConflictDoNothing();
    }

    const [hydrated] = await hydrateMovies([created], null);
    return hydrated;
  } catch (err) {
    wrapDbError('Admin movie creation failed', err);
  }
}

export async function updateMovieByAdminPg(
  movieId: number,
  payload: ValidatedAdminMovie & { popularity?: number }
): Promise<Movie | null> {
  try {
    await ensureSeededPg();
    const [existing] = await db
      .select()
      .from(movies)
      .where(eq(movies.id, movieId))
      .limit(1);
    if (!existing) return null;

    const [updated] = await db
      .update(movies)
      .set({
        title: payload.title,
        director: payload.director,
        releaseYear: payload.release_year,
        runtimeMin: payload.runtime_min,
        country: payload.country,
        overview: payload.overview,
        visualNote: payload.visual_note,
        posterPath: payload.poster_path ?? null,
        motif: payload.motif,
        voteAvg: payload.vote_avg,
        popularity: payload.popularity ?? existing.popularity,
      })
      .where(eq(movies.id, movieId))
      .returning();

    await db.delete(movieGenres).where(eq(movieGenres.movieId, movieId));
    for (const gId of payload.genreIds) {
      await db
        .insert(movieGenres)
        .values({ movieId, genreId: gId })
        .onConflictDoNothing();
    }

    const [hydrated] = await hydrateMovies([updated], null);
    return hydrated;
  } catch (err) {
    wrapDbError('Admin movie update failed', err);
  }
}

export async function deleteMovieByAdminPg(movieId: number): Promise<boolean> {
  try {
    const deleted = await db
      .delete(movies)
      .where(eq(movies.id, movieId))
      .returning({ id: movies.id });
    return deleted.length > 0;
  } catch (err) {
    wrapDbError('Admin movie delete failed', err);
  }
}
