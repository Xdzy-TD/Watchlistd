import { Check, ChevronDown, Search, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { DirectorSummary } from '../types';
import { filterDirectors, normalizeSearchText } from '../utils/directorFilter';

interface DirectorComboboxProps {
  directors: DirectorSummary[];
  value: string;
  totalArchiveCount: number;
  onChange: (director: string) => void;
}

interface DirectorOption {
  value: string;
  label: string;
  count: number;
}

export function DirectorCombobox({
  directors,
  value,
  totalArchiveCount,
  onChange,
}: DirectorComboboxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const listboxId = useId();
  const searchId = useId();

  const filteredDirectors = useMemo(
    () => filterDirectors(directors, query),
    [directors, query]
  );

  const showAllOption = useMemo(() => {
    const normalized = normalizeSearchText(query);
    return !normalized || 'all directors'.includes(normalized);
  }, [query]);

  const options = useMemo<DirectorOption[]>(() => {
    const list: DirectorOption[] = [];
    if (showAllOption) {
      list.push({
        value: '',
        label: 'All Directors',
        count: totalArchiveCount,
      });
    }
    for (const d of filteredDirectors) {
      list.push({ value: d.name, label: d.name, count: d.count });
    }
    return list;
  }, [filteredDirectors, showAllOption, totalArchiveCount]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [open]);

  useEffect(() => {
    if (open) {
      const selectedIdx = options.findIndex((opt) => opt.value === value);
      setActiveIndex(selectedIdx >= 0 ? selectedIdx : 0);
      window.requestAnimationFrame(() => {
        searchInputRef.current?.focus();
      });
    } else {
      setQuery('');
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const el = optionRefs.current[activeIndex];
    if (el) {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex, open]);

  const selectOption = (nextValue: string) => {
    onChange(nextValue);
    setOpen(false);
    setQuery('');
    window.requestAnimationFrame(() => {
      triggerRef.current?.focus();
    });
  };

  const handleTriggerKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (
      event.key === 'ArrowDown' ||
      event.key === 'ArrowUp' ||
      event.key === 'Enter' ||
      event.key === ' '
    ) {
      event.preventDefault();
      setOpen(true);
    } else if (event.key === 'Escape' && open) {
      event.preventDefault();
      setOpen(false);
    }
  };

  const handleSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (options.length > 0) {
        setActiveIndex((prev) => (prev + 1) % options.length);
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (options.length > 0) {
        setActiveIndex((prev) => (prev - 1 + options.length) % options.length);
      }
    } else if (event.key === 'Home') {
      event.preventDefault();
      if (options.length > 0) setActiveIndex(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      if (options.length > 0) setActiveIndex(options.length - 1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const target = options[activeIndex];
      if (target) {
        selectOption(target.value);
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    } else if (event.key === 'Tab') {
      setOpen(false);
    }
  };

  const selectedSummary = useMemo(
    () => directors.find((d) => d.name === value) ?? null,
    [directors, value]
  );

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        ref={triggerRef}
        id="archive-director"
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={
          value ? `Filter by director: ${value}` : 'Filter by director'
        }
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleTriggerKeyDown}
        className={`flex w-full items-center justify-between gap-2 border py-2.5 pr-3.5 pl-3.5 text-left text-sm transition-colors focus:outline-none focus-visible:border-[#8C6834] dark:focus-visible:border-[#E6C690] ${
          open || value
            ? 'border-[#8C6834] bg-[#EFECE5] text-[#161514] dark:border-[#E6C690] dark:bg-[#17386A] dark:text-[#F3F1EC]'
            : 'border-[#DDD7CC] bg-[#EFECE5] text-[#161514] hover:border-[#8C6834]/70 dark:border-[#2B518A] dark:bg-[#17386A] dark:text-[#F3F1EC] dark:hover:border-[#E6C690]/70'
        }`}
      >
        <span
          className={`flex min-w-0 items-baseline gap-2 ${
            value ? 'pr-7' : ''
          }`}
        >
          <span
            className={`truncate ${
              value ? 'font-medium' : 'text-[#161514] dark:text-[#F3F1EC]'
            }`}
          >
            {value || 'All Directors'}
          </span>
          {selectedSummary && (
            <span className="shrink-0 font-mono-tabular text-xs text-[#8C6834] dark:text-[#E6C690]">
              {selectedSummary.count}
            </span>
          )}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`h-4 w-4 shrink-0 text-[#5E5A53] transition-transform duration-150 dark:text-[#BFD2EA] ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {value && (
        <button
          type="button"
          aria-label={`Clear director filter (${value})`}
          onClick={() => {
            onChange('');
            setOpen(false);
            triggerRef.current?.focus();
          }}
          className="absolute top-1/2 right-9 -translate-y-1/2 p-1 text-[#5E5A53] transition-colors hover:text-[#161514] focus:outline-none focus-visible:text-[#161514] dark:text-[#BFD2EA] dark:hover:text-[#F3F1EC] dark:focus-visible:text-[#F3F1EC]"
        >
          <X aria-hidden="true" className="h-3.5 w-3.5" />
        </button>
      )}

      {open && (
        <div className="absolute top-full right-0 left-0 z-40 mt-1 border border-[#DDD7CC] bg-[#F7F4EE] shadow-[0_14px_32px_-12px_rgba(22,21,20,0.22)] dark:border-[#2B518A] dark:bg-[#0E2447] dark:shadow-[0_18px_40px_-12px_rgba(4,12,26,0.65)]">
          <div className="border-b border-[#DDD7CC] p-2.5 dark:border-[#2B518A]">
            <label htmlFor={searchId} className="sr-only">
              Search directors
            </label>
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#5E5A53] dark:text-[#BFD2EA]"
              />
              <input
                ref={searchInputRef}
                id={searchId}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Filter directors A–Z…"
                aria-autocomplete="list"
                aria-controls={listboxId}
                className="w-full border border-[#DDD7CC] bg-[#EFECE5] py-1.5 pr-7 pl-8 text-xs text-[#161514] placeholder:text-[#5E5A53]/75 focus:border-[#8C6834] focus:outline-none dark:border-[#2B518A] dark:bg-[#17386A] dark:text-[#F3F1EC] dark:placeholder:text-[#BFD2EA]/75 dark:focus:border-[#E6C690]"
              />
              {query && (
                <button
                  type="button"
                  aria-label="Clear director search"
                  onClick={() => {
                    setQuery('');
                    searchInputRef.current?.focus();
                  }}
                  className="absolute top-1/2 right-2 -translate-y-1/2 text-[#5E5A53] hover:text-[#161514] dark:text-[#BFD2EA] dark:hover:text-[#F3F1EC]"
                >
                  <X aria-hidden="true" className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>

          <div
            id={listboxId}
            role="listbox"
            aria-label="Directors sorted alphabetically"
            className="max-h-72 overflow-y-auto py-1"
          >
            {options.length === 0 ? (
              <p className="px-3.5 py-6 text-center text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
                No directors match &ldquo;{query.trim()}&rdquo;.
              </p>
            ) : (
              options.map((opt, index) => {
                const isSelected = opt.value === value;
                const isHighlighted = index === activeIndex;
                return (
                  <button
                    key={opt.value || '__all__'}
                    ref={(el) => {
                      optionRefs.current[index] = el;
                    }}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => selectOption(opt.value)}
                    className={`flex w-full items-center justify-between gap-3 px-3.5 py-2 text-left text-sm transition-colors ${
                      isHighlighted
                        ? 'bg-[#EFECE5] text-[#161514] dark:bg-[#17386A] dark:text-[#F3F1EC]'
                        : 'text-[#161514]/90 dark:text-[#F3F1EC]/90'
                    } ${
                      opt.value === ''
                        ? 'border-b border-[#DDD7CC]/70 pb-2.5 mb-0.5 dark:border-[#2B518A]/70'
                        : ''
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className={`truncate ${
                          isSelected
                            ? 'font-medium text-[#8C6834] dark:text-[#E6C690]'
                            : ''
                        }`}
                      >
                        {opt.label}
                      </span>
                      {isSelected && (
                        <Check
                          aria-hidden="true"
                          className="h-3.5 w-3.5 shrink-0 text-[#8C6834] dark:text-[#E6C690]"
                        />
                      )}
                    </span>
                    <span
                      className={`shrink-0 font-mono-tabular text-xs ${
                        isSelected
                          ? 'text-[#8C6834] dark:text-[#E6C690]'
                          : 'text-[#5E5A53] dark:text-[#BFD2EA]'
                      }`}
                    >
                      {opt.count}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          <div className="flex items-center justify-between border-t border-[#DDD7CC] px-3.5 py-2 font-mono-tabular text-[11px] text-[#5E5A53] dark:border-[#2B518A] dark:text-[#BFD2EA]">
            <span>
              {query.trim()
                ? `${filteredDirectors.length} of ${directors.length} directors`
                : `${directors.length} directors · A–Z`}
            </span>
            <span>↑↓ · Enter</span>
          </div>
        </div>
      )}
    </div>
  );
}
