import { Star } from 'lucide-react';
import type { Movie } from '../types';
import { FilmPoster } from './FilmPoster';

interface MovieCardProps {
  movie: Movie;
  onSelect: (movieId: number) => void;
  matchPercent?: number;
  subtitleNote?: string;
}

export function MovieCard({
  movie,
  onSelect,
  matchPercent,
  subtitleNote,
}: MovieCardProps) {
  return (
    <article className="group flex flex-col">
      <a
        href={`/movie/${movie.id}`}
        onClick={(e) => {
          e.preventDefault();
          onSelect(movie.id);
        }}
        className="block overflow-hidden border border-[#DDD7CC] bg-[#EFECE5] transition-colors duration-200 hover:border-[#8C6834] dark:border-[#2B518A] dark:bg-[#17386A] dark:hover:border-[#E6C690]"
      >
        <FilmPoster movie={movie} size="card" />
      </a>

      <div className="mt-3 flex flex-col gap-1">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-editorial text-lg font-medium leading-snug text-[#161514] dark:text-[#F3F1EC]">
            <a
              href={`/movie/${movie.id}`}
              onClick={(e) => {
                e.preventDefault();
                onSelect(movie.id);
              }}
              className="hover:text-[#8C6834] transition-colors dark:hover:text-[#E6C690]"
            >
              {movie.title}
            </a>
          </h3>
          {typeof matchPercent === 'number' && (
            <span className="shrink-0 font-mono-tabular text-xs font-medium text-[#8C6834] dark:text-[#E6C690]">
              {matchPercent.toFixed(1)}% match
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
          <span className="font-mono-tabular">{movie.release_year}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate max-w-[140px]">{movie.director}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">{movie.vote_avg.toFixed(1)}</span>
          {movie.user_rating ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-mono-tabular text-[#8C6834] dark:text-[#E6C690]">
                <Star aria-hidden="true" className="h-3 w-3 fill-current" />
                <span>{movie.user_rating}</span>
              </span>
            </>
          ) : null}
        </div>

        {subtitleNote ? (
          <p className="mt-0.5 text-xs text-[#5E5A53] dark:text-[#BFD2EA] line-clamp-1">
            {subtitleNote}
          </p>
        ) : null}
      </div>
    </article>
  );
}
