export type PosterMotif =
  | 'monolith'
  | 'accretion'
  | 'labyrinth'
  | 'staircase'
  | 'lighthouse'
  | 'eclipse'
  | 'crimson_corridor'
  | 'desert_horizon'
  | 'totem'
  | 'cathedral'
  | 'ocean_abyss'
  | 'metropolis'
  | 'cinema_eye'
  | 'pendulum'
  | 'alpine_facade'
  | 'bamboo_mist'
  | 'rose_shadow'
  | 'chessboard'
  | 'hourglass'
  | 'train_bridge'
  | 'mirror_portal'
  | 'volcano_ash'
  | 'venetian_arch'
  | 'orbit_station'
  | 'neon_rain'
  | 'violin_bow'
  | 'crown_obsidian'
  | 'island_fog'
  | 'prism_refraction'
  | 'theatre_curtain'
  | 'desert_dune'
  | 'snow_pine'
  | 'harbor_crane'
  | 'spiral_shell'
  | 'golden_ratio'
  | 'celestial_map';

export interface Genre {
  id: number;
  tmdb_id: number;
  name: string;
}

export interface Movie {
  id: number;
  tmdb_id: number;
  title: string;
  release_year: number;
  overview: string;
  poster_path: string | null;
  director: string;
  runtime_min: number;
  country: string;
  motif: PosterMotif;
  palette: [string, string, string];
  visual_note: string;
  popularity: number;
  vote_avg: number;
  vote_count: number;
  genres: Genre[];
  genreIds: number[];
  user_rating?: number | null;
}

export interface ReviewRecord {
  id: number;
  movie_id: number;
  movie_title?: string;
  movie_year?: number;
  movie_director?: string;
  user_id: number | null;
  author_name: string;
  rating: number;
  headline: string;
  body: string;
  contains_spoilers: boolean;
  likes_count: number;
  liked_by_me?: boolean;
  can_delete?: boolean;
  ai_spoiler_prob?: number | null;
  ai_flagged?: boolean;
  ai_moderation_status?: 'approved' | 'flagged';
  ai_critique_style?: string | null;
  ai_depth_score?: number | null;
  created_at: string;
}

export interface LiveFilmBrief {
  movie_id: number;
  brief_text: string;
  sources: GroundingSource[];
  updated_at: string;
  cached: boolean;
}

export interface WatchFitEvaluation {
  movie_id: number;
  recommend_prob: number;
  recommend_confidence: number;
  watch_occasion: string;
  watch_occasion_label: string;
  watch_occasion_confidence: number;
  taste_alignment_score: number;
  taste_alignment_max: number;
  taste_alignment_label: string;
  taste_alignment_confidence: number;
  rated_sample_count: number;
}

export interface DiscoverPayload {
  trending: Movie[];
  newReleases: Movie[];
  topRated: Movie[];
  recentReviews: ReviewRecord[];
}

export interface MovieDetail extends Movie {
  community_avg: number | null;
  community_count: number;
  related: Movie[];
  reviews?: ReviewRecord[];
}

export interface UserRatingRecord {
  movie_id: number;
  rating: number;
  rated_at: string;
  movie: Movie;
}

export interface RatedMovieInput {
  movie_id: number;
  rating: number;
  genreIds: number[];
}

export interface ScoredMovie {
  movie: Movie;
  score: number;
  matchPercent: number;
  affinity: number;
  quality: number;
  recency: number;
  key: number;
}

export interface UserAccount {
  id: number;
  email: string;
  display_name: string;
  role?: 'admin' | 'member';
  email_verified_at: string | null;
  created_at: string;
  ratings_count: number;
  auth_provider?: 'google' | 'password';
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface ChatMessageRecord {
  id: string;
  role: 'user' | 'model';
  content: string;
  sources?: GroundingSource[];
  createdAt?: string;
}

export interface ChatPageContext {
  movieTitle?: string;
  director?: string;
  releaseYear?: number;
}

export interface DirectorSummary {
  name: string;
  count: number;
}

export interface PaginatedMoviesResponse {
  movies: Movie[];
  total: number;
  page: number;
  perPage: number;
  totalPages: number;
  genres: Genre[];
  directors: DirectorSummary[];
  years: number[];
}

export interface RecommendationsPayload {
  candidates: Movie[];
  ratedMovies: RatedMovieInput[];
  globalMean: number;
  genres: Genre[];
  authenticated: boolean;
}

export interface AdminUserRecord {
  id: number;
  email: string;
  display_name: string;
  role: 'admin' | 'member';
  auth_provider: 'google' | 'password';
  email_verified: boolean;
  ratings_count: number;
  created_at: string;
}

export interface AdminRatingRecord {
  user_id: number;
  user_email: string;
  user_display_name: string;
  movie_id: number;
  movie_title: string;
  movie_year: number;
  rating: number;
  rated_at: string;
}

export interface AdminOverviewResponse {
  metrics: {
    moviesCount: number;
    directorsCount: number;
    genresCount: number;
    usersCount: number;
    ratingsCount: number;
    reviewsCount?: number;
    chatMessagesCount: number;
    averageRating: number | null;
  };
  genreBreakdown: Array<{ id: number; name: string; count: number }>;
  recentRatings: AdminRatingRecord[];
  genres: Genre[];
}

export interface AdminMoviePayload {
  title: string;
  director: string;
  release_year: number;
  runtime_min: number;
  country: string;
  overview: string;
  visual_note?: string;
  poster_path?: string | null;
  motif?: PosterMotif;
  vote_avg?: number;
  popularity?: number;
  genreIds: number[];
}


