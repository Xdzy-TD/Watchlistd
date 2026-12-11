import fs from 'node:fs';
import path from 'node:path';
import {
  getMovieBasicForPoster,
  saveResolvedPosterUrl,
} from '../src/db/repository.ts';

const POSTER_CACHE_DIR = path.resolve(process.cwd(), 'data', 'posters');
const inFlight = new Map<string, Promise<Buffer | null>>();

function normalizeTitle(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’‘:.,!?-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function resizeImdbUrl(url: string, width: number): string {
  if (!url.includes('media-amazon.com')) return url;
  return url.replace(/\._V1_[^.]*\.jpg$/i, `._V1_UX${width}_.jpg`);
}

interface ImdbSuggestionItem {
  id?: string;
  l?: string;
  q?: string;
  qid?: string;
  y?: number;
  i?: {
    imageUrl?: string;
    height?: number;
    width?: number;
  };
}

async function queryImdbPoster(
  title: string,
  year: number
): Promise<string | null> {
  const queries = [
    `${title} ${year}`,
    title,
  ];
  const targetNorm = normalizeTitle(title);

  for (const q of queries) {
    try {
      const slug = encodeURIComponent(q.slice(0, 60));
      const url = `https://v3.sg.media-imdb.com/suggestion/x/${slug}.json`;
      const res = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; watchlistd/1.0)' },
        signal: AbortSignal.timeout(5500),
      });
      if (!res.ok) continue;
      const json = (await res.json()) as { d?: ImdbSuggestionItem[] };
      const items = (json.d ?? []).filter((item) => Boolean(item.i?.imageUrl));
      if (items.length === 0) continue;

      let best: ImdbSuggestionItem | null = null;
      let bestScore = -1;

      for (const item of items) {
        let score = 0;
        const itemNorm = normalizeTitle(item.l ?? '');
        const isMovie =
          item.qid === 'movie' ||
          item.qid === 'tvMovie' ||
          item.q === 'feature' ||
          item.q === 'TV movie';
        if (isMovie) score += 40;
        if (itemNorm === targetNorm) score += 50;
        else if (
          itemNorm.includes(targetNorm) ||
          targetNorm.includes(itemNorm)
        ) {
          score += 25;
        }
        if (typeof item.y === 'number') {
          const diff = Math.abs(item.y - year);
          if (diff === 0) score += 45;
          else if (diff === 1) score += 25;
          else if (diff <= 3) score += 8;
          else score -= 15;
        }
        // Prefer vertical portrait poster ratios
        if (
          item.i?.height &&
          item.i?.width &&
          item.i.height > item.i.width * 1.15
        ) {
          score += 12;
        }

        if (score > bestScore) {
          bestScore = score;
          best = item;
        }
      }

      if (best?.i?.imageUrl && bestScore >= 30) {
        return best.i.imageUrl;
      }
    } catch {
      // try next query
    }
  }
  return null;
}

async function queryWikipediaPoster(
  title: string,
  year: number
): Promise<string | null> {
  const candidates = [
    `${title} (${year} film)`,
    `${title} (film)`,
    title,
  ];
  for (const pageTitle of candidates) {
    try {
      const slug = encodeURIComponent(pageTitle.replace(/ /g, '_'));
      const res = await fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${slug}`,
        {
          headers: { 'User-Agent': 'watchlistd/1.0 (cinema-archive)' },
          signal: AbortSignal.timeout(5000),
        }
      );
      if (!res.ok) continue;
      const json = (await res.json()) as {
        type?: string;
        thumbnail?: { source?: string };
        originalimage?: { source?: string };
      };
      if (json.type === 'disambiguation') continue;
      const img = json.thumbnail?.source || json.originalimage?.source;
      if (img && /\.(jpe?g|png|webp)(\?|$)/i.test(img)) {
        return img;
      }
    } catch {
      // continue
    }
  }
  return null;
}

export async function lookupOfficialPosterUrl(
  title: string,
  year: number
): Promise<string | null> {
  const imdb = await queryImdbPoster(title, year);
  if (imdb) return imdb;
  return queryWikipediaPoster(title, year);
}

export function clearCachedPosterFile(movieId: number): void {
  for (const size of ['card', 'detail']) {
    const filePath = path.join(POSTER_CACHE_DIR, `${movieId}_${size}.jpg`);
    if (fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch {
        // ignore
      }
    }
  }
}

export async function getOfficialPosterBuffer(
  movieId: number,
  size: 'card' | 'detail' = 'card'
): Promise<{ buffer: Buffer; contentType: string } | null> {
  fs.mkdirSync(POSTER_CACHE_DIR, { recursive: true });
  const cacheKey = `${movieId}_${size}`;
  const cacheFile = path.join(POSTER_CACHE_DIR, `${cacheKey}.jpg`);

  if (fs.existsSync(cacheFile)) {
    try {
      const stat = fs.statSync(cacheFile);
      if (stat.size > 512) {
        return {
          buffer: fs.readFileSync(cacheFile),
          contentType: 'image/jpeg',
        };
      }
    } catch {
      // re-fetch
    }
  }

  let promise = inFlight.get(cacheKey);
  if (!promise) {
    promise = (async () => {
      try {
        const movie = await getMovieBasicForPoster(movieId);
        if (!movie) return null;

        let posterUrl =
          movie.poster_path && /^https?:\/\//i.test(movie.poster_path)
            ? movie.poster_path
            : null;

        if (!posterUrl) {
          posterUrl = await lookupOfficialPosterUrl(
            movie.title,
            movie.release_year
          );
          if (posterUrl) {
            await saveResolvedPosterUrl(movie.id, posterUrl);
          }
        }

        if (!posterUrl) return null;

        const targetWidth = size === 'detail' ? 680 : 420;
        const fetchUrl = resizeImdbUrl(posterUrl, targetWidth);
        const imgRes = await fetch(fetchUrl, {
          headers: { 'User-Agent': 'Mozilla/5.0 (compatible; watchlistd/1.0)' },
          signal: AbortSignal.timeout(7000),
        });
        if (!imgRes.ok) return null;

        const arrayBuf = await imgRes.arrayBuffer();
        const buf = Buffer.from(arrayBuf);
        if (buf.length < 512) return null;

        try {
          fs.writeFileSync(cacheFile, buf);
        } catch {
          // ignore cache write issues
        }
        return buf;
      } catch {
        return null;
      } finally {
        inFlight.delete(cacheKey);
      }
    })();
    inFlight.set(cacheKey, promise);
  }

  const buffer = await promise;
  if (!buffer) return null;
  return { buffer, contentType: 'image/jpeg' };
}
