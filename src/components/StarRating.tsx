import { Star, X } from 'lucide-react';

interface StarRatingProps {
  movieId: number;
  movieTitle: string;
  value: number | null;
  disabled?: boolean;
  onChange: (rating: number) => void;
  onRemove?: () => void;
  compact?: boolean;
}

const LABELS: Record<number, string> = {
  1: '1 star — Unconvincing',
  2: '2 stars — Flawed',
  3: '3 stars — Notable',
  4: '4 stars — Distinguished',
  5: '5 stars — Masterwork',
};

export function StarRating({
  movieId,
  movieTitle,
  value,
  disabled = false,
  onChange,
  onRemove,
  compact = false,
}: StarRatingProps) {
  const groupName = `rating-movie-${movieId}`;

  return (
    <fieldset className="m-0 border-0 p-0">
      <legend className="sr-only">
        Rate {movieTitle} from 1 to 5 stars
      </legend>
      <div className="flex flex-wrap items-center gap-3">
        <div
          role="radiogroup"
          aria-label={`Star rating for ${movieTitle}`}
          className="inline-flex items-center gap-1"
        >
          {[1, 2, 3, 4, 5].map((star) => {
            const checked = value === star;
            const filled = value !== null && star <= value;
            return (
              <label
                key={star}
                className={`relative inline-flex cursor-pointer items-center justify-center rounded transition-colors ${
                  compact ? 'h-9 w-9' : 'h-11 w-11'
                } ${
                  disabled
                    ? 'cursor-not-allowed opacity-50'
                    : 'hover:bg-[#161514]/5 dark:hover:bg-[#F3F1EC]/5'
                }`}
                title={LABELS[star]}
              >
                <input
                  type="radio"
                  name={groupName}
                  value={star}
                  checked={checked}
                  disabled={disabled}
                  onChange={() => onChange(star)}
                  aria-label={LABELS[star]}
                  className="peer sr-only"
                />
                <Star
                  aria-hidden="true"
                  className={`${compact ? 'h-4 w-4' : 'h-5 w-5'} transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#E6C690] ${
                    filled
                      ? 'fill-[#8C6834] text-[#8C6834] dark:fill-[#E6C690] dark:text-[#E6C690]'
                      : 'fill-transparent text-[#5E5A53] dark:text-[#BFD2EA]'
                  }`}
                />
                <span className="sr-only">{LABELS[star]}</span>
              </label>
            );
          })}
        </div>

        <div className="flex items-center gap-3 text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
          <span className="font-mono-tabular">
            {value ? `${value} / 5` : 'Unrated'}
          </span>
          {value !== null && onRemove && (
            <button
              type="button"
              onClick={onRemove}
              disabled={disabled}
              aria-label={`Remove rating for ${movieTitle}`}
              className="inline-flex items-center gap-1 text-xs underline-offset-4 hover:text-[#161514] hover:underline disabled:opacity-50 dark:hover:text-[#F3F1EC]"
            >
              <X aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Remove</span>
            </button>
          )}
        </div>
      </div>
    </fieldset>
  );
}
