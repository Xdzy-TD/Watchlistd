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

export interface MovieDetail extends Movie {
  community_avg: number | null;
  community_count: number;
  related: Movie[];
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
