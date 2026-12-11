/**
 * Gemini Decision 1 (gemini-decision-1) Server-Side Service
 * Uses dedicated v1beta GoogleGenAI client with zero generated output tokens
 * for calibrated review moderation/rubric scoring and personalized watch-fit checks.
 */
import { GoogleGenAI } from '@google/genai';
import type { WatchFitEvaluation } from '../src/types.ts';
import { GeminiServiceError } from './gemini.ts';

let decisionsClient: GoogleGenAI | null = null;
let decisionsClientKey = '';

function getDecisionsClient(): GoogleGenAI {
  const apiKey = (process.env['GEMINI_API_KEY'] ?? '').trim();
  if (
    !apiKey ||
    /^(MY_GEMINI_API_KEY|YOUR_GEMINI_API_KEY|CHANGE_ME|REPLACE_ME)$/i.test(
      apiKey
    )
  ) {
    throw new GeminiServiceError(
      'Calibrated Decision 1 scoring requires a Gemini API key. Please configure GEMINI_API_KEY in Settings > Secrets.',
      503
    );
  }
  if (!decisionsClient || decisionsClientKey !== apiKey) {
    decisionsClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    decisionsClientKey = apiKey;
  }
  return decisionsClient;
}

function mapDecisionError(err: unknown): GeminiServiceError {
  if (err instanceof GeminiServiceError) return err;
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const status = (err as { status?: number })?.status;
  if (status === 429 || /429|RESOURCE_EXHAUSTED|quota/i.test(msg)) {
    return new GeminiServiceError(
      'Gemini Decision 1 quota is temporarily reached. Please try again shortly.',
      429
    );
  }
  if (
    status === 401 ||
    status === 403 ||
    /API_KEY_INVALID|PERMISSION_DENIED|UNAUTHENTICATED|API key/i.test(msg)
  ) {
    return new GeminiServiceError(
      'The Gemini API key is missing or invalid. Please check GEMINI_API_KEY in Settings > Secrets.',
      503
    );
  }
  if (
    status === 400 &&
    /safety|prohibited_content|blocklist|content_blocked/i.test(msg)
  ) {
    return new GeminiServiceError(
      'This text could not be evaluated due to safety policy restrictions.',
      400
    );
  }
  return new GeminiServiceError(
    'Unable to run calibrated Decision 1 scoring at this moment.',
    502
  );
}

export interface ReviewDecisionResult {
  spoilerProb: number;
  autoSpoiler: boolean;
  needsModerationProb: number;
  flagged: boolean;
  moderationStatus: 'approved' | 'flagged';
  critiqueStyle: string;
  depthScore: number;
}

const REVIEW_DEPTH_RUBRIC = [
  'Brief one-line reaction with no reasoning or detail.',
  'Casual impression mentioning a general feeling or single element.',
  'Thoughtful review discussing performances, direction, or themes clearly.',
  'Insightful, substantive film criticism analyzing craft, form, and meaning.',
];

export async function evaluateReviewWithDecisions(params: {
  movieTitle: string;
  movieYear: number;
  rating: number;
  headline: string;
  body: string;
}): Promise<ReviewDecisionResult> {
  const decisionsAi = getDecisionsClient();

  const payload = {
    film: { title: params.movieTitle, year: params.movieYear },
    review: {
      rating_out_of_5: params.rating,
      headline: params.headline,
      body: params.body,
    },
  };

  try {
    const result = await decisionsAi.decisions.create({
      model: 'gemini-decision-1',
      input: [
        {
          type: 'text',
          text:
            'Evaluate the following community film review payload:\n' +
            JSON.stringify(payload),
        },
      ],
      questions: {
        is_spoiler: {
          type: 'noul',
          instructions:
            'Does the review text reveal specific plot twists, character deaths, surprise reveals, or ending outcomes of the film?',
          criteria: {
            true_description:
              'Explicitly describes ending events, twist reveals, secret identities, or major unannounced plot turns.',
            false_description:
              'General impressions, mood, craft, premise setup, or thematic commentary without spoiling twists or endings.',
          },
        },
        needs_moderation: {
          type: 'noul',
          instructions:
            'Does the review contain hate speech, slurs, harassment, abusive personal attacks, or promotional spam links?',
          criteria: {
            true_description:
              'Abusive slurs, harassment directed at people, spam URLs, or gibberish.',
            false_description:
              'Legitimate movie criticism, even if strongly negative or impassioned.',
          },
        },
        critique_style: {
          type: 'choice',
          instructions:
            'Which primary review style best characterizes this film review?',
          criteria: {
            analytical:
              'Examines themes, symbolism, narrative structure, or social subtext.',
            brief_reaction:
              'Short, punchy gut reaction or quick thumbs-up/down impression.',
            craft_focused:
              'Focuses on cinematography, editing, score, sound design, direction, or acting craft.',
            personal_reflection:
              'Centers on emotional resonance, atmosphere, or personal viewing experience.',
          },
        },
        editorial_depth: {
          type: 'score',
          instructions:
            'Rate the critical depth and editorial usefulness of this review for other cinema viewers.',
          criteria: REVIEW_DEPTH_RUBRIC,
        },
      },
    });

    const answers = result.answers;
    if (!answers) {
      throw new GeminiServiceError(
        'Decision 1 did not return calibrated answers for this review.',
        502
      );
    }

    const spoilerAns = answers.is_spoiler;
    const modAns = answers.needs_moderation;
    const styleAns = answers.critique_style;
    const depthAns = answers.editorial_depth;

    const spoilerProb =
      spoilerAns?.type === 'noul' ? Number(spoilerAns.noul.toFixed(3)) : 0.05;
    const needsModerationProb =
      modAns?.type === 'noul' ? Number(modAns.noul.toFixed(3)) : 0.05;
    const critiqueStyle =
      styleAns?.type === 'choice' ? styleAns.choice : 'personal_reflection';
    const depthScore =
      depthAns?.type === 'score' ? Number(depthAns.score.toFixed(2)) : 1.5;

    const autoSpoiler = spoilerProb >= 0.7;
    const flagged = needsModerationProb >= 0.65;

    return {
      spoilerProb,
      autoSpoiler,
      needsModerationProb,
      flagged,
      moderationStatus: flagged ? 'flagged' : 'approved',
      critiqueStyle,
      depthScore,
    };
  } catch (err) {
    throw mapDecisionError(err);
  }
}

const WATCH_OCCASION_LABELS: Record<string, string> = {
  essential_watch: 'Essential Next Watch',
  mood_dependent: 'Right Mood Pick',
  stretch_pick: 'Adventurous Stretch',
  skip_for_now: 'Lower Priority For You',
};

const TASTE_ALIGNMENT_RUBRIC = [
  'Clear mismatch with the viewer’s demonstrated film tastes.',
  'Slight overlap, though tone or pacing diverges noticeably.',
  'Balanced middle ground with moderate appeal.',
  'Strong alignment with the viewer’s preferred directors, genres, or mood.',
  'Core match directly in line with the viewer’s highest-rated cinema.',
];

export async function evaluateWatchFitWithDecisions(params: {
  movie: {
    id: number;
    title: string;
    director: string;
    release_year: number;
    runtime_min: number;
    country: string;
    vote_avg: number;
    overview: string;
    genres: string[];
  };
  ratedHistory: Array<{
    title: string;
    director: string;
    release_year: number;
    rating: number;
    genres: string[];
  }>;
}): Promise<WatchFitEvaluation> {
  const decisionsAi = getDecisionsClient();

  const payload = {
    candidate_film: {
      title: params.movie.title,
      director: params.movie.director,
      year: params.movie.release_year,
      runtime_min: params.movie.runtime_min,
      country: params.movie.country,
      archive_score: params.movie.vote_avg,
      genres: params.movie.genres,
      overview: params.movie.overview,
    },
    viewer_rated_films: params.ratedHistory.slice(0, 20),
  };

  try {
    const result = await decisionsAi.decisions.create({
      model: 'gemini-decision-1',
      input: [
        {
          type: 'text',
          text:
            'Evaluate how well `candidate_film` fits the viewer based on `viewer_rated_films`:\n' +
            JSON.stringify(payload),
        },
      ],
      questions: {
        recommend_watch: {
          type: 'noul',
          instructions:
            'Based on `viewer_rated_films` (or general cinephile merit if the history is small), will this viewer genuinely appreciate `candidate_film`?',
          criteria: {
            true_description:
              'Strong thematic, tonal, stylistic, or genre affinity with the films the viewer rated 4 or 5 stars.',
            false_description:
              'Clashes with the viewer’s preferences or resembles genres/styles they rated poorly.',
          },
        },
        watch_occasion: {
          type: 'choice',
          instructions:
            'How should `candidate_film` be prioritized on this viewer’s watchlist?',
          criteria: {
            essential_watch:
              'Must-see priority that closely aligns with their favorite cinema.',
            mood_dependent:
              'Great fit when they are specifically in the mood for its genre, pace, or runtime.',
            skip_for_now:
              'Low alignment with their current viewing profile.',
            stretch_pick:
              'Acclaimed film outside their usual pattern that could broaden their taste.',
          },
        },
        taste_alignment: {
          type: 'score',
          instructions:
            'Score the overall taste alignment between `candidate_film` and `viewer_rated_films`.',
          criteria: TASTE_ALIGNMENT_RUBRIC,
        },
      },
    });

    const answers = result.answers;
    if (!answers) {
      throw new GeminiServiceError(
        'Decision 1 did not return watch-fit calibration.',
        502
      );
    }

    const recAns = answers.recommend_watch;
    const occAns = answers.watch_occasion;
    const alignAns = answers.taste_alignment;

    const recommendProb =
      recAns?.type === 'noul' ? Number(recAns.noul.toFixed(3)) : 0.5;
    const recommendConfidence =
      recAns?.type === 'noul' ? Number(recAns.confidence.toFixed(3)) : 0.5;

    const watchOccasion =
      occAns?.type === 'choice' ? occAns.choice : 'mood_dependent';
    const watchOccasionConfidence =
      occAns?.type === 'choice' ? Number(occAns.confidence.toFixed(3)) : 0.5;

    let tasteScore = 2.0;
    let tasteConfidence = 0.5;
    let tasteLabel = TASTE_ALIGNMENT_RUBRIC[2];

    if (alignAns?.type === 'score') {
      tasteScore = Number(alignAns.score.toFixed(2));
      tasteConfidence = Number(alignAns.confidence.toFixed(3));
      const topIdx = Object.entries(alignAns.probabilities).sort(
        ([, a], [, b]) => b - a
      )[0]?.[0];
      if (topIdx && alignAns.legend[topIdx]) {
        tasteLabel = alignAns.legend[topIdx];
      }
    }

    return {
      movie_id: params.movie.id,
      recommend_prob: recommendProb,
      recommend_confidence: recommendConfidence,
      watch_occasion: watchOccasion,
      watch_occasion_label:
        WATCH_OCCASION_LABELS[watchOccasion] || 'Right Mood Pick',
      watch_occasion_confidence: watchOccasionConfidence,
      taste_alignment_score: tasteScore,
      taste_alignment_max: TASTE_ALIGNMENT_RUBRIC.length - 1,
      taste_alignment_label: tasteLabel,
      taste_alignment_confidence: tasteConfidence,
      rated_sample_count: params.ratedHistory.length,
    };
  } catch (err) {
    throw mapDecisionError(err);
  }
}
