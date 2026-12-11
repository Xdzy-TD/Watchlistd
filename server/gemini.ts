import { GoogleGenAI } from '@google/genai';

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface ChatTurnInput {
  role: 'user' | 'model';
  content: string;
}

export interface CinemaChatResult {
  reply: string;
  sources: GroundingSource[];
}

const SYSTEM_INSTRUCTION = [
  'You are the Watchlistd Cinema Archivist, an erudite, composed film historian and curator for the Watchlistd cinema archive.',
  'Speak with measured clarity and genuine film scholarship—precise, engaging, and free of filler or slang.',
  'When discussing filmography, releases, awards, box office, streaming availability, or recent cinema news, use Google Search grounding to verify facts.',
  'Recommend specific films, double features, directors, and thematic links thoughtfully, keeping replies concise (2–4 crisp paragraphs or a short structured list when recommending multiple works).',
].join(' ');

let sharedAiClient: GoogleGenAI | null = null;
let sharedAiClientKey = '';

function getAiClient(): GoogleGenAI {
  const apiKey = (process.env['GEMINI_API_KEY'] ?? '').trim();
  if (!apiKey || /^(MY_GEMINI_API_KEY|YOUR_GEMINI_API_KEY|CHANGE_ME|REPLACE_ME)$/i.test(apiKey)) {
    throw new GeminiServiceError(
      'The Cinema Concierge requires a Gemini API key. Please add or select GEMINI_API_KEY in Settings > Secrets.',
      503
    );
  }
  if (!sharedAiClient || sharedAiClientKey !== apiKey) {
    sharedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    sharedAiClientKey = apiKey;
  }
  return sharedAiClient;
}

export function sanitizeGroundingUri(rawUri: unknown): string | null {
  if (typeof rawUri !== 'string' || !rawUri.trim()) return null;
  try {
    const parsed = new URL(rawUri.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function extractGroundingSources(
  groundingChunks: unknown
): GroundingSource[] {
  if (!Array.isArray(groundingChunks)) return [];
  const seen = new Set<string>();
  const sources: GroundingSource[] = [];

  for (const chunk of groundingChunks) {
    const web = (chunk as { web?: { uri?: unknown; title?: unknown } })?.web;
    if (!web) continue;
    const safeUri = sanitizeGroundingUri(web.uri);
    if (!safeUri || seen.has(safeUri)) continue;
    seen.add(safeUri);
    const title =
      typeof web.title === 'string' && web.title.trim().length > 0
        ? web.title.trim().slice(0, 140)
        : new URL(safeUri).hostname;
    sources.push({ title, uri: safeUri });
    if (sources.length >= 6) break;
  }

  return sources;
}

export class GeminiServiceError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 502) {
    super(message);
    this.name = 'GeminiServiceError';
    this.statusCode = statusCode;
  }
}

function isQuotaOrUnavailableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const status = (err as { status?: number })?.status;
  return (
    status === 429 ||
    status === 404 ||
    status === 503 ||
    /429|RESOURCE_EXHAUSTED|quota|rate[- ]?limit|NOT_FOUND|overloaded/i.test(msg)
  );
}

function toFriendlyGeminiError(err: unknown): GeminiServiceError {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const status = (err as { status?: number })?.status;
  if (status === 429 || /429|RESOURCE_EXHAUSTED|quota|rate[- ]?limit/i.test(msg)) {
    return new GeminiServiceError(
      'The Cinema Concierge has temporarily reached its Gemini Search quota. Please pause briefly and try your inquiry again.',
      429
    );
  }
  if (
    status === 401 ||
    status === 403 ||
    /API key|GEMINI_API_KEY|API_KEY_INVALID|PERMISSION_DENIED|UNAUTHENTICATED/i.test(msg)
  ) {
    return new GeminiServiceError(
      'The Gemini API key is missing or invalid. Please check or select your GEMINI_API_KEY in Settings > Secrets.',
      503
    );
  }
  return new GeminiServiceError(
    'The Cinema Concierge could not complete your inquiry at this moment. Please try again shortly.',
    502
  );
}

export async function runCinemaConciergeTurn(params: {
  history: ChatTurnInput[];
  message: string;
  pageContext?: {
    movieTitle?: string;
    director?: string;
    releaseYear?: number;
  } | null;
}): Promise<CinemaChatResult> {
  const ai = getAiClient();

  const contextNote =
    params.pageContext?.movieTitle
      ? `\n\n[Current film on screen: "${params.pageContext.movieTitle}"${
          params.pageContext.releaseYear
            ? ` (${params.pageContext.releaseYear})`
            : ''
        }${
          params.pageContext.director
            ? `, directed by ${params.pageContext.director}`
            : ''
        }. Use this context only if the user refers to "this film" or "this director".]`
      : '';

  const recentHistory = params.history.slice(-12).map((turn) => ({
    role: turn.role,
    parts: [{ text: turn.content.slice(0, 2000) }],
  }));

  const contents = [
    ...recentHistory,
    {
      role: 'user' as const,
      parts: [{ text: params.message.slice(0, 2000) }],
    },
  ];

  const modelsToTry = ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'] as const;
  let lastError: unknown = null;

  for (let i = 0; i < modelsToTry.length; i += 1) {
    const model = modelsToTry[i];
    try {
      const response = await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION + contextNote,
          tools: [{ googleSearch: {} }],
        },
      });

      const reply = (response.text ?? '').trim();
      if (!reply) {
        throw new GeminiServiceError(
          'The Cinema Concierge returned an empty response. Please rephrase your inquiry.',
          502
        );
      }

      const chunks =
        response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const sources = extractGroundingSources(chunks);

      return { reply, sources };
    } catch (err) {
      lastError = err;
      if (i < modelsToTry.length - 1 && isQuotaOrUnavailableError(err)) {
        continue;
      }
      if (err instanceof GeminiServiceError) {
        throw err;
      }
      throw toFriendlyGeminiError(err);
    }
  }

  throw toFriendlyGeminiError(lastError);
}

export async function generateLiveFilmBrief(params: {
  title: string;
  director: string;
  releaseYear: number;
  country: string;
}): Promise<CinemaChatResult> {
  const ai = getAiClient();

  const prompt = [
    `Provide a concise, up-to-date cinema brief for the film "${params.title}" (${params.releaseYear}), directed by ${params.director} (${params.country}).`,
    'Structure the response into three short plain-text paragraphs with clear labels (no markdown bullet spam or hashtags):',
    '1. Where to Watch: Current major streaming, rental, or theatrical availability.',
    '2. Awards & Recognition: Key festival premieres, Academy Awards, or major critical honors.',
    '3. Critical Consensus & Context: How critics and audiences view the film today.',
    'Keep the total response crisp (under 180 words) and strictly factual using live Google Search results.',
  ].join('\n');

  const modelsToTry = ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'] as const;
  let lastError: unknown = null;

  for (let i = 0; i < modelsToTry.length; i += 1) {
    const model = modelsToTry[i];
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction:
            'You are a concise, factual cinema researcher for Watchlistd. Always verify streaming availability, awards, and critical reception using Google Search grounding. Never invent streaming platforms or awards.',
          tools: [{ googleSearch: {} }],
        },
      });

      const reply = (response.text ?? '').trim();
      if (!reply) {
        throw new GeminiServiceError(
          'Live Film Brief returned an empty response. Please try refreshing.',
          502
        );
      }

      const chunks =
        response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const sources = extractGroundingSources(chunks);

      return { reply, sources };
    } catch (err) {
      lastError = err;
      if (i < modelsToTry.length - 1 && isQuotaOrUnavailableError(err)) {
        continue;
      }
      if (err instanceof GeminiServiceError) {
        throw err;
      }
      throw toFriendlyGeminiError(err);
    }
  }

  throw toFriendlyGeminiError(lastError);
}


