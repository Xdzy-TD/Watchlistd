import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  clearChatHistoryPg,
  clearFailedLoginsPg,
  consumePasswordResetPg,
  createPasswordResetPg,
  createPasswordUserPg,
  createSessionPg,
  deleteRatingPg,
  deleteSessionByHashPg,
  deleteUserAccountPg,
  findUserByEmailPg,
  getChatHistoryPg,
  getExportDataPg,
  getMovieDetailPg,
  getRatingsCountForUser,
  getRecommendationsDataPg,
  getUserRatingsPg,
  isLoginRateLimitedPg,
  listMoviesPg,
  markEmailVerifiedPg,
  recordFailedLoginPg,
  saveChatExchangePg,
  upsertRatingPg,
} from './src/db/repository.ts';
import {
  SESSION_TTL_MS,
  checkRatingRateLimit,
  clearSessionCookie,
  generateToken,
  getClientIp,
  hashPassword,
  resolveAuthContext,
  setSessionCookie,
  sha256,
  verifyCsrfForAuth,
  verifyPassword,
} from './src/middleware/auth.ts';
import {
  GeminiServiceError,
  runCinemaConciergeTurn,
  type ChatTurnInput,
} from './server/gemini.ts';

const PORT = Number(process.env['PORT']) || 3000;
const IS_PROD = process.env['NODE_ENV'] === 'production';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sanitizeDisplayName(input: unknown): string {
  if (typeof input !== 'string') return '';
  return input.trim().replace(/\s+/g, ' ').slice(0, 80);
}

function parsePositiveInt(val: unknown): number | null {
  const n = Number(val);
  if (!Number.isInteger(n) || n <= 0) return null;
  return n;
}

function sendServerError(res: Response, fallbackMessage: string, error: unknown): void {
  console.error(fallbackMessage, error);
  res.status(500).json({ error: fallbackMessage });
}

async function startServer() {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline' https://apis.google.com https://www.gstatic.com",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com data:",
        "img-src 'self' data: blob: https://image.tmdb.org https://*.googleusercontent.com",
        "connect-src 'self' ws: wss: https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com https://*.firebaseapp.com",
        "frame-src 'self' https://*.firebaseapp.com https://accounts.google.com",
        "object-src 'none'",
        "base-uri 'self'",
      ].join('; ')
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=()'
    );
    res.setHeader(
      'Strict-Transport-Security',
      'max-age=31536000; includeSubDomains'
    );
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'watchlistd' });
  });

  app.get('/api/auth/me', async (req, res) => {
    try {
      const auth = await resolveAuthContext(req);
      if (!auth) {
        res.json({ user: null, csrfToken: null });
        return;
      }
      res.json({ user: auth.user, csrfToken: auth.csrfToken });
    } catch (error) {
      sendServerError(res, 'Unable to verify session.', error);
    }
  });

  app.post('/api/auth/register', async (req, res) => {
    try {
      const { email, displayName, password, ageConfirmed } = req.body ?? {};
      const cleanEmail =
        typeof email === 'string' ? email.trim().toLowerCase() : '';
      const cleanName = sanitizeDisplayName(displayName);

      if (!EMAIL_RE.test(cleanEmail) || cleanEmail.length > 254) {
        res.status(400).json({ error: 'Please provide a valid email address.' });
        return;
      }
      if (cleanName.length < 2) {
        res
          .status(400)
          .json({ error: 'Display name must contain at least two characters.' });
        return;
      }
      if (
        typeof password !== 'string' ||
        password.length < 8 ||
        password.length > 128
      ) {
        res
          .status(400)
          .json({ error: 'Password must be between 8 and 128 characters.' });
        return;
      }
      if (ageConfirmed !== true) {
        res.status(400).json({
          error:
            'Under India’s DPDP Act, 2023, you must confirm that you are at least 18 years of age or registering with verifiable parental or guardian consent.',
        });
        return;
      }

      const existing = await findUserByEmailPg(cleanEmail);
      if (existing) {
        res
          .status(409)
          .json({ error: 'An account is already registered under this email.' });
        return;
      }

      const passwordHash = hashPassword(password);
      const user = await createPasswordUserPg(cleanEmail, cleanName, passwordHash);

      const rawToken = generateToken(32);
      const tokenHash = sha256(rawToken);
      const csrfToken = generateToken(24);
      const now = Date.now();
      await createSessionPg(
        tokenHash,
        user.id,
        csrfToken,
        now,
        now + SESSION_TTL_MS
      );
      setSessionCookie(req, res, rawToken);

      res.status(201).json({
        user,
        csrfToken,
        sessionToken: rawToken,
      });
    } catch (error) {
      sendServerError(res, 'Unable to complete registration.', error);
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      const { email, password } = req.body ?? {};
      const cleanEmail =
        typeof email === 'string' ? email.trim().toLowerCase() : '';
      const ip = getClientIp(req);

      if (!EMAIL_RE.test(cleanEmail) || typeof password !== 'string') {
        res.status(400).json({ error: 'Please provide your email and password.' });
        return;
      }

      const windowStart = Date.now() - 15 * 60 * 1000;
      if (await isLoginRateLimitedPg(cleanEmail, ip, windowStart)) {
        res.status(429).json({
          error:
            'Too many unsuccessful sign-in attempts. Access is paused for 15 minutes.',
        });
        return;
      }

      const userRow = await findUserByEmailPg(cleanEmail);
      if (!userRow || !verifyPassword(password, userRow.passwordHash)) {
        await recordFailedLoginPg(cleanEmail, ip);
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      await clearFailedLoginsPg(cleanEmail, ip);

      const rawToken = generateToken(32);
      const tokenHash = sha256(rawToken);
      const csrfToken = generateToken(24);
      const now = Date.now();
      await createSessionPg(
        tokenHash,
        userRow.id,
        csrfToken,
        now,
        now + SESSION_TTL_MS
      );
      setSessionCookie(req, res, rawToken);

      const ratingsCount = await getRatingsCountForUser(userRow.id);

      res.json({
        user: {
          id: userRow.id,
          email: userRow.email,
          display_name: userRow.displayName,
          email_verified_at: userRow.emailVerifiedAt
            ? userRow.emailVerifiedAt.toISOString()
            : null,
          created_at: userRow.createdAt.toISOString(),
          ratings_count: ratingsCount,
          auth_provider: userRow.uid ? 'google' : 'password',
        },
        csrfToken,
        sessionToken: rawToken,
      });
    } catch (error) {
      sendServerError(res, 'Unable to sign in.', error);
    }
  });

  app.post('/api/auth/logout', async (req, res) => {
    try {
      const auth = await resolveAuthContext(req);
      if (auth && !auth.viaFirebase && auth.tokenHash) {
        if (!verifyCsrfForAuth(req, auth)) {
          res.status(403).json({ error: 'Invalid security token.' });
          return;
        }
        await deleteSessionByHashPg(auth.tokenHash);
      }
      clearSessionCookie(req, res);
      res.json({ ok: true });
    } catch (error) {
      sendServerError(res, 'Unable to sign out.', error);
    }
  });

  app.post('/api/auth/verify-email', async (req, res) => {
    try {
      const auth = await resolveAuthContext(req);
      if (!auth) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      if (!verifyCsrfForAuth(req, auth)) {
        res.status(403).json({ error: 'Invalid security token.' });
        return;
      }
      const updated = await markEmailVerifiedPg(auth.user.id);
      if (!updated) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }
      res.json({ user: updated });
    } catch (error) {
      sendServerError(res, 'Unable to verify email.', error);
    }
  });

  app.post('/api/auth/forgot-password', async (req, res) => {
    try {
      const cleanEmail =
        typeof req.body?.email === 'string'
          ? req.body.email.trim().toLowerCase()
          : '';
      if (!EMAIL_RE.test(cleanEmail)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }

      const userRow = await findUserByEmailPg(cleanEmail);
      let previewResetToken: string | undefined;

      if (userRow && userRow.passwordHash) {
        const rawToken = generateToken(24);
        const tokenHash = sha256(rawToken);
        const expiresAt = Date.now() + 60 * 60 * 1000;
        await createPasswordResetPg(userRow.id, tokenHash, expiresAt);
        previewResetToken = rawToken;
      }

      res.json({
        message:
          'If an account exists for that email address, a single-use recovery token has been issued.',
        previewResetToken,
      });
    } catch (error) {
      sendServerError(res, 'Unable to initiate password reset.', error);
    }
  });

  app.post('/api/auth/reset-password', async (req, res) => {
    try {
      const rawToken =
        typeof req.body?.token === 'string' ? req.body.token.trim() : '';
      const newPassword =
        typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

      if (!rawToken || newPassword.length < 8 || newPassword.length > 128) {
        res.status(400).json({
          error:
            'Provide a valid recovery token and a new password of at least 8 characters.',
        });
        return;
      }

      const consumed = await consumePasswordResetPg(
        sha256(rawToken),
        hashPassword(newPassword)
      );

      if (!consumed) {
        res
          .status(400)
          .json({ error: 'This reset token is invalid, expired, or already used.' });
        return;
      }

      res.json({
        message: 'Your password has been updated. You may now sign in.',
      });
    } catch (error) {
      sendServerError(res, 'Unable to update password.', error);
    }
  });

  app.get('/api/movies', async (req, res) => {
    try {
      const auth = await resolveAuthContext(req);
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const director =
        typeof req.query.director === 'string' ? req.query.director.trim() : '';
      const genreId = parsePositiveInt(req.query.genre);
      const year = parsePositiveInt(req.query.year);
      const decade = parsePositiveInt(req.query.decade);
      const sort =
        typeof req.query.sort === 'string' ? req.query.sort : 'popularity';
      const page = Math.max(1, parsePositiveInt(req.query.page) ?? 1);

      const data = await listMoviesPg({
        q,
        director,
        genreId,
        year,
        decade,
        sort,
        page,
        userId: auth?.user.id ?? null,
      });

      res.json(data);
    } catch (error) {
      sendServerError(res, 'Unable to retrieve the archive catalogue.', error);
    }
  });

  async function handleGetMovie(req: Request, res: Response) {
    try {
      const id = parsePositiveInt(req.params.id ?? req.query.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid film identifier.' });
        return;
      }

      const auth = await resolveAuthContext(req);
      const movie = await getMovieDetailPg(id, auth?.user.id ?? null);
      if (!movie) {
        res.status(404).json({ error: 'Film not found in the archive.' });
        return;
      }

      res.json(movie);
    } catch (error) {
      sendServerError(res, 'Unable to retrieve film record.', error);
    }
  }

  app.get('/api/movie/:id', handleGetMovie);
  app.get('/api/movie', handleGetMovie);

  app.post('/api/rate', async (req, res) => {
    try {
      const auth = await resolveAuthContext(req);
      if (!auth) {
        res.status(401).json({ error: 'Please sign in to record a rating.' });
        return;
      }
      if (!verifyCsrfForAuth(req, auth)) {
        res.status(403).json({ error: 'Invalid security token.' });
        return;
      }
      if (!checkRatingRateLimit(auth.user.id)) {
        res.status(429).json({
          error:
            'Rating rate limit exceeded. Please pause briefly before continuing.',
        });
        return;
      }

      const movieId = parsePositiveInt(req.body?.movieId);
      const rating = Number(req.body?.rating);

      if (!movieId) {
        res.status(400).json({ error: 'Invalid film identifier.' });
        return;
      }
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        res
          .status(400)
          .json({ error: 'Ratings must be a whole number from 1 to 5 stars.' });
        return;
      }

      const result = await upsertRatingPg(auth.user.id, movieId, rating);
      if (!result.found) {
        res.status(404).json({ error: 'Film not found.' });
        return;
      }

      res.json({
        ok: true,
        movieId,
        rating,
        ratingsCount: result.ratingsCount,
      });
    } catch (error) {
      sendServerError(res, 'Unable to save rating.', error);
    }
  });

  app.post('/api/rate_delete', async (req, res) => {
    try {
      const auth = await resolveAuthContext(req);
      if (!auth) {
        res.status(401).json({ error: 'Please sign in to manage ratings.' });
        return;
      }
      if (!verifyCsrfForAuth(req, auth)) {
        res.status(403).json({ error: 'Invalid security token.' });
        return;
      }

      const movieId = parsePositiveInt(req.body?.movieId);
      if (!movieId) {
        res.status(400).json({ error: 'Invalid film identifier.' });
        return;
      }

      const ratingsCount = await deleteRatingPg(auth.user.id, movieId);
      res.json({
        ok: true,
        movieId,
        ratingsCount,
      });
    } catch (error) {
      sendServerError(res, 'Unable to remove rating.', error);
    }
  });

  app.get('/api/recommendations', async (req, res) => {
    try {
      const auth = await resolveAuthContext(req);
      const data = await getRecommendationsDataPg(auth?.user.id ?? null);
      res.json(data);
    } catch (error) {
      sendServerError(res, 'Unable to generate recommendations.', error);
    }
  });

  app.get('/api/my_ratings', async (req, res) => {
    try {
      const auth = await resolveAuthContext(req);
      if (!auth) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      const items = await getUserRatingsPg(auth.user.id);
      res.json({ ratings: items });
    } catch (error) {
      sendServerError(res, 'Unable to retrieve your ratings.', error);
    }
  });

  app.get('/api/chat/history', async (req, res) => {
    try {
      const auth = await resolveAuthContext(req);
      if (!auth) {
        res.json({ messages: [], persisted: false });
        return;
      }
      const messages = await getChatHistoryPg(auth.user.id);
      res.json({ messages, persisted: true });
    } catch (error) {
      sendServerError(res, 'Unable to load conversation history.', error);
    }
  });

  app.post('/api/chat', async (req, res) => {
    try {
      const rawMessage =
        typeof req.body?.message === 'string' ? req.body.message.trim() : '';
      if (!rawMessage) {
        res.status(400).json({ error: 'Please enter a cinema question.' });
        return;
      }
      if (rawMessage.length > 2000) {
        res.status(400).json({
          error: 'Messages must be 2,000 characters or fewer.',
        });
        return;
      }

      const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];
      const history: ChatTurnInput[] = [];
      for (const item of rawHistory.slice(-12)) {
        if (
          item &&
          (item.role === 'user' || item.role === 'model') &&
          typeof item.content === 'string' &&
          item.content.trim().length > 0
        ) {
          history.push({
            role: item.role,
            content: item.content.trim().slice(0, 2000),
          });
        }
      }

      const rawContext = req.body?.pageContext;
      const pageContext =
        rawContext && typeof rawContext === 'object'
          ? {
              movieTitle:
                typeof rawContext.movieTitle === 'string'
                  ? rawContext.movieTitle.trim().slice(0, 140)
                  : undefined,
              director:
                typeof rawContext.director === 'string'
                  ? rawContext.director.trim().slice(0, 120)
                  : undefined,
              releaseYear:
                typeof rawContext.releaseYear === 'number'
                  ? rawContext.releaseYear
                  : undefined,
            }
          : null;

      const auth = await resolveAuthContext(req);
      const result = await runCinemaConciergeTurn({
        history,
        message: rawMessage,
        pageContext,
      });

      if (auth) {
        await saveChatExchangePg(
          auth.user.id,
          rawMessage,
          result.reply,
          result.sources
        );
      }

      res.json({
        reply: result.reply,
        sources: result.sources,
        persisted: Boolean(auth),
      });
    } catch (error) {
      if (error instanceof GeminiServiceError) {
        res.status(error.statusCode).json({ error: error.message });
        return;
      }
      sendServerError(
        res,
        'The Cinema Concierge could not complete your inquiry.',
        error
      );
    }
  });

  app.delete('/api/chat/history', async (req, res) => {
    try {
      const auth = await resolveAuthContext(req);
      if (!auth) {
        res.json({ ok: true });
        return;
      }
      if (!verifyCsrfForAuth(req, auth)) {
        res.status(403).json({ error: 'Invalid security token.' });
        return;
      }
      await clearChatHistoryPg(auth.user.id);
      res.json({ ok: true });
    } catch (error) {
      sendServerError(res, 'Unable to clear conversation history.', error);
    }
  });

  app.get('/api/export', async (req, res) => {
    try {
      const auth = await resolveAuthContext(req);
      if (!auth) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }

      const payload = await getExportDataPg(auth.user);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="watchlistd-personal-data.json"'
      );
      res.send(JSON.stringify(payload, null, 2));
    } catch (error) {
      sendServerError(res, 'Unable to export personal data.', error);
    }
  });

  app.post('/api/account_delete', async (req, res) => {
    try {
      const auth = await resolveAuthContext(req);
      if (!auth) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      if (!verifyCsrfForAuth(req, auth)) {
        res.status(403).json({ error: 'Invalid security token.' });
        return;
      }

      const confirmation =
        typeof req.body?.confirmation === 'string'
          ? req.body.confirmation.trim()
          : '';
      if (confirmation !== 'DELETE') {
        res.status(400).json({
          error: 'Please type DELETE to confirm permanent account erasure.',
        });
        return;
      }

      await deleteUserAccountPg(auth.user.id, auth.user.email);
      clearSessionCookie(req, res);
      res.json({
        ok: true,
        message: 'Account and all ratings permanently deleted.',
      });
    } catch (error) {
      sendServerError(res, 'Unable to delete account.', error);
    }
  });

  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'Endpoint not found.' });
  });

  const httpServer = http.createServer(app);

  if (!IS_PROD) {
    const hmrDisabled = process.env['DISABLE_HMR'] === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`watchlistd running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start watchlistd server:', err);
  process.exit(1);
});
