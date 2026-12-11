import { relations } from 'drizzle-orm';
import {
  bigint,
  boolean,
  doublePrecision,
  index,
  integer,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').unique(),
  email: text('email').notNull().unique(),
  displayName: text('display_name').notNull(),
  role: text('role').notNull().default('member'),
  passwordHash: text('password_hash'),
  emailVerifiedAt: timestamp('email_verified_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  deletedAt: timestamp('deleted_at'),
});

export const genres = pgTable('genres', {
  id: integer('id').primaryKey(),
  tmdbId: integer('tmdb_id').notNull().unique(),
  name: text('name').notNull(),
});

export const movies = pgTable(
  'movies',
  {
    id: integer('id').primaryKey(),
    tmdbId: integer('tmdb_id').notNull().unique(),
    title: text('title').notNull(),
    releaseYear: integer('release_year').notNull(),
    overview: text('overview').notNull(),
    posterPath: text('poster_path'),
    director: text('director').notNull(),
    runtimeMin: integer('runtime_min').notNull(),
    country: text('country').notNull(),
    motif: text('motif').notNull(),
    paletteJson: text('palette_json').notNull(),
    visualNote: text('visual_note').notNull(),
    popularity: doublePrecision('popularity').notNull(),
    voteAvg: doublePrecision('vote_avg').notNull(),
    voteCount: integer('vote_count').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_movies_title').on(table.title),
    index('idx_movies_director').on(table.director),
    index('idx_movies_year').on(table.releaseYear),
    index('idx_movies_popularity').on(table.popularity),
  ]
);

export const movieGenres = pgTable(
  'movie_genres',
  {
    movieId: integer('movie_id')
      .notNull()
      .references(() => movies.id, { onDelete: 'cascade' }),
    genreId: integer('genre_id')
      .notNull()
      .references(() => genres.id, { onDelete: 'cascade' }),
  },
  (table) => [primaryKey({ columns: [table.movieId, table.genreId] })]
);

export const ratings = pgTable(
  'ratings',
  {
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    movieId: integer('movie_id')
      .notNull()
      .references(() => movies.id, { onDelete: 'cascade' }),
    rating: integer('rating').notNull(),
    ratedAt: timestamp('rated_at').defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.movieId] }),
    index('idx_ratings_movie_id').on(table.movieId),
  ]
);

export const reviews = pgTable(
  'reviews',
  {
    id: serial('id').primaryKey(),
    movieId: integer('movie_id')
      .notNull()
      .references(() => movies.id, { onDelete: 'cascade' }),
    userId: integer('user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    authorName: text('author_name').notNull(),
    rating: integer('rating').notNull(),
    headline: text('headline').notNull(),
    body: text('body').notNull(),
    containsSpoilers: boolean('contains_spoilers').notNull().default(false),
    likesCount: integer('likes_count').notNull().default(0),
    aiSpoilerProb: doublePrecision('ai_spoiler_prob'),
    aiFlagged: boolean('ai_flagged').notNull().default(false),
    aiModerationStatus: text('ai_moderation_status')
      .notNull()
      .default('approved'),
    aiCritiqueStyle: text('ai_critique_style'),
    aiDepthScore: doublePrecision('ai_depth_score'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_reviews_movie_id').on(table.movieId),
    index('idx_reviews_created_at').on(table.createdAt),
    index('idx_reviews_moderation').on(table.aiModerationStatus),
  ]
);

export const reviewLikes = pgTable(
  'review_likes',
  {
    reviewId: integer('review_id')
      .notNull()
      .references(() => reviews.id, { onDelete: 'cascade' }),
    voterKey: text('voter_key').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.reviewId, table.voterKey] })]
);

export const filmLiveBriefs = pgTable('film_live_briefs', {
  movieId: integer('movie_id')
    .primaryKey()
    .references(() => movies.id, { onDelete: 'cascade' }),
  briefText: text('brief_text').notNull(),
  sourcesJson: text('sources_json').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const chatMessages = pgTable(
  'chat_messages',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: text('role').notNull(),
    content: text('content').notNull(),
    sourcesJson: text('sources_json'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_chat_messages_user_id').on(table.userId)]
);

export const sessions = pgTable('sessions', {
  tokenHash: text('token_hash').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  csrfToken: text('csrf_token').notNull(),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  expiresAt: bigint('expires_at', { mode: 'number' }).notNull(),
});

export const loginAttempts = pgTable(
  'login_attempts',
  {
    id: serial('id').primaryKey(),
    email: text('email').notNull(),
    ip: text('ip').notNull(),
    attemptedAt: bigint('attempted_at', { mode: 'number' }).notNull(),
  },
  (table) => [
    index('idx_login_attempts_lookup').on(
      table.email,
      table.ip,
      table.attemptedAt
    ),
  ]
);

export const passwordResets = pgTable('password_resets', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: bigint('expires_at', { mode: 'number' }).notNull(),
  usedAt: bigint('used_at', { mode: 'number' }),
});

export const usersRelations = relations(users, ({ many }) => ({
  ratings: many(ratings),
  reviews: many(reviews),
  chatMessages: many(chatMessages),
}));

export const ratingsRelations = relations(ratings, ({ one }) => ({
  user: one(users, {
    fields: [ratings.userId],
    references: [users.id],
  }),
  movie: one(movies, {
    fields: [ratings.movieId],
    references: [movies.id],
  }),
}));

export const reviewsRelations = relations(reviews, ({ one, many }) => ({
  user: one(users, {
    fields: [reviews.userId],
    references: [users.id],
  }),
  movie: one(movies, {
    fields: [reviews.movieId],
    references: [movies.id],
  }),
  likes: many(reviewLikes),
}));

export const reviewLikesRelations = relations(reviewLikes, ({ one }) => ({
  review: one(reviews, {
    fields: [reviewLikes.reviewId],
    references: [reviews.id],
  }),
}));

export const filmLiveBriefsRelations = relations(filmLiveBriefs, ({ one }) => ({
  movie: one(movies, {
    fields: [filmLiveBriefs.movieId],
    references: [movies.id],
  }),
}));

export const chatMessagesRelations = relations(chatMessages, ({ one }) => ({
  user: one(users, {
    fields: [chatMessages.userId],
    references: [users.id],
  }),
}));
