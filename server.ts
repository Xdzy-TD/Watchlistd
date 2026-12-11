import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {
  bootstrapAdminUserPg,
  clearChatHistoryPg,
  clearFailedLoginsPg,
  consumePasswordResetPg,
  createMovieByAdminPg,
  createPasswordResetPg,
  createPasswordUserPg,
  createSessionPg,
  deleteMemberByAdminPg,
  deleteMovieByAdminPg,
  deleteRatingByAdminPg,
  deleteRatingPg,
  deleteSessionByHashPg,
  deleteUserAccountPg,
  ensureEnvAdminUserPg,
  findAdminUserByEmailPg,
  findUserByEmailPg,
  getAdminOverviewPg,
  getChatHistoryPg,
  getExportDataPg,
  getMovieDetailPg,
  getRatingsCountForUser,
  getRecommendationsDataPg,
  getUserRatingsPg,
  hasAnyAdminUserPg,
  isLoginRateLimitedPg,
  listAdminRatingsPg,
  listAdminUsersPg,
  listMoviesPg,
  markEmailVerifiedPg,
  recordFailedLoginPg,
  saveChatExchangePg,
  updateAdminPasswordPg,
  updateMovieByAdminPg,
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
  timingSafeStringEqual,
  verifyCsrfForAuth,
  verifyPassword,
  type AuthContext,
} from './src/middleware/auth.ts';
import {
  isValidAdminUsername,
  normalizeAdminUsername,
  validateAdminMoviePayload,
} from './src/utils/adminValidation.ts';
import {
  GeminiServiceError,
  runCinemaConciergeTurn,
  type ChatTurnInput,
} from './server/gemini.ts';

const PORT = Number(process.env['PORT']) || 3000;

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

      if (
        (!EMAIL_RE.test(cleanEmail) && !isValidAdminUsername(cleanEmail)) ||
        typeof password !== 'string' ||
        password.length > 128
      ) {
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
          role: userRow.role === 'admin' ? 'admin' : 'member',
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

  // ---------------------------------------------------------------------------
  // Administrator Panel API (Strictly restricted to role === 'admin')
  // ---------------------------------------------------------------------------
  app.use('/api/admin', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    next();
  });

  async function requireAdminAuth(
    req: Request,
    res: Response,
    checkCsrf = false
  ): Promise<AuthContext | null> {
    const auth = await resolveAuthContext(req);
    if (!auth) {
      res.status(401).json({ error: 'Administrator sign-in required.' });
      return null;
    }
    if (auth.user.role !== 'admin') {
      res.status(403).json({
        error: 'Access denied. This console is restricted to archive administrators.',
      });
      return null;
    }
    if (checkCsrf && !verifyCsrfForAuth(req, auth)) {
      res.status(403).json({ error: 'Invalid security token.' });
      return null;
    }
    return auth;
  }

  function getEffectiveEnvAdminPassword(): string {
    const raw = (process.env['ADMIN_PASSWORD'] ?? '').trim();
    if (!raw || /^(MY_ADMIN_PASSWORD|YOUR_ADMIN_PASSWORD|CHANGE_ME|REPLACE_ME)$/i.test(raw)) {
      return '';
    }
    return raw;
  }

  app.get('/api/admin/status', async (req, res) => {
    try {
      const hasEnvAdmin = getEffectiveEnvAdminPassword().length > 0;
      const initialized = (await hasAnyAdminUserPg()) || hasEnvAdmin;
      const auth = await resolveAuthContext(req);
      const isAdmin = Boolean(auth && auth.user.role === 'admin');
      res.json({
        initialized,
        isAdmin,
        username: isAdmin ? auth?.user.email ?? null : null,
      });
    } catch (error) {
      sendServerError(res, 'Unable to check administrator status.', error);
    }
  });

  app.post('/api/admin/bootstrap', async (req, res) => {
    try {
      const envPassword = getEffectiveEnvAdminPassword();
      if (envPassword.length > 0) {
        res.status(409).json({
          error: 'Administrator credentials are already managed via server configuration.',
        });
        return;
      }

      const username = normalizeAdminUsername(req.body?.username);
      const password =
        typeof req.body?.password === 'string' ? req.body.password : '';

      if (!isValidAdminUsername(username)) {
        res.status(400).json({
          error: 'Enter a valid administrator username (for example, admin@adtu).',
        });
        return;
      }
      if (password.length < 8 || password.length > 128) {
        res.status(400).json({
          error: 'Administrator password must be between 8 and 128 characters.',
        });
        return;
      }

      const passwordHash = hashPassword(password);
      const created = await bootstrapAdminUserPg(username, passwordHash);
      if (!created) {
        res.status(409).json({
          error: 'Administrator credentials have already been claimed.',
        });
        return;
      }

      const rawToken = generateToken(32);
      const csrfToken = generateToken(24);
      const now = Date.now();
      await createSessionPg(
        sha256(rawToken),
        created.id,
        csrfToken,
        now,
        now + SESSION_TTL_MS
      );
      setSessionCookie(req, res, rawToken);

      res.status(201).json({
        user: created,
        csrfToken,
        sessionToken: rawToken,
      });
    } catch (error) {
      sendServerError(res, 'Unable to establish administrator credentials.', error);
    }
  });

  app.post('/api/admin/login', async (req, res) => {
    try {
      const username = normalizeAdminUsername(req.body?.username);
      const password =
        typeof req.body?.password === 'string' ? req.body.password : '';
      const ip = getClientIp(req);

      if (!isValidAdminUsername(username) || !password || password.length > 128) {
        res.status(400).json({
          error: 'Enter your administrator username and password.',
        });
        return;
      }

      const windowStart = Date.now() - 15 * 60 * 1000;
      if (await isLoginRateLimitedPg(`admin:${username}`, ip, windowStart)) {
        res.status(429).json({
          error: 'Too many failed administrator attempts. Please wait 15 minutes.',
        });
        return;
      }

      const envPassword = getEffectiveEnvAdminPassword();
      const envUsername = normalizeAdminUsername(
        process.env['ADMIN_USERNAME'] || 'admin@adtu'
      );

      let adminUser = null;

      const record = await findAdminUserByEmailPg(username);
      if (record && record.passwordHash) {
        if (verifyPassword(password, record.passwordHash)) {
          adminUser = record.user;
        }
      } else if (envPassword.length > 0 && !(await hasAnyAdminUserPg())) {
        const userMatches = timingSafeStringEqual(username, envUsername);
        const passMatches = timingSafeStringEqual(password, envPassword);
        if (userMatches && passMatches) {
          adminUser = await ensureEnvAdminUserPg(envUsername);
        }
      }

      if (!adminUser) {
        await recordFailedLoginPg(`admin:${username}`, ip);
        res.status(401).json({
          error: 'Invalid administrator username or password.',
        });
        return;
      }

      await clearFailedLoginsPg(`admin:${username}`, ip);

      const rawToken = generateToken(32);
      const csrfToken = generateToken(24);
      const now = Date.now();
      await createSessionPg(
        sha256(rawToken),
        adminUser.id,
        csrfToken,
        now,
        now + SESSION_TTL_MS
      );
      setSessionCookie(req, res, rawToken);

      res.json({
        user: adminUser,
        csrfToken,
        sessionToken: rawToken,
      });
    } catch (error) {
      sendServerError(res, 'Administrator sign-in failed.', error);
    }
  });

  app.post('/api/admin/logout', async (req, res) => {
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
      sendServerError(res, 'Unable to sign out of administrator session.', error);
    }
  });

  app.post('/api/admin/change-password', async (req, res) => {
    try {
      const auth = await requireAdminAuth(req, res, true);
      if (!auth) return;

      const currentPassword =
        typeof req.body?.currentPassword === 'string'
          ? req.body.currentPassword
          : '';
      const newPassword =
        typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

      if (!currentPassword || currentPassword.length > 128) {
        res.status(400).json({ error: 'Enter your current administrator password.' });
        return;
      }
      if (newPassword.length < 8 || newPassword.length > 128) {
        res.status(400).json({
          error: 'New administrator password must be between 8 and 128 characters.',
        });
        return;
      }

      const record = await findAdminUserByEmailPg(auth.user.email);
      if (!record || !record.passwordHash) {
        res.status(400).json({
          error:
            'Administrator password is managed via server environment configuration.',
        });
        return;
      }
      if (!verifyPassword(currentPassword, record.passwordHash)) {
        res.status(401).json({ error: 'Current password is incorrect.' });
        return;
      }

      const newHash = hashPassword(newPassword);
      await updateAdminPasswordPg(auth.user.id, newHash);

      const rawToken = generateToken(32);
      const csrfToken = generateToken(24);
      const now = Date.now();
      await createSessionPg(
        sha256(rawToken),
        auth.user.id,
        csrfToken,
        now,
        now + SESSION_TTL_MS
      );
      setSessionCookie(req, res, rawToken);

      res.json({
        ok: true,
        message: 'Administrator password updated and prior sessions revoked.',
        csrfToken,
        sessionToken: rawToken,
      });
    } catch (error) {
      sendServerError(res, 'Unable to update administrator password.', error);
    }
  });

  app.get('/api/admin/overview', async (req, res) => {
    try {
      const auth = await requireAdminAuth(req, res, false);
      if (!auth) return;
      const overview = await getAdminOverviewPg();
      res.json(overview);
    } catch (error) {
      sendServerError(res, 'Unable to load archive overview.', error);
    }
  });

  app.get('/api/admin/users', async (req, res) => {
    try {
      const auth = await requireAdminAuth(req, res, false);
      if (!auth) return;
      const usersList = await listAdminUsersPg();
      res.json({ users: usersList });
    } catch (error) {
      sendServerError(res, 'Unable to load member directory.', error);
    }
  });

  app.delete('/api/admin/users/:id', async (req, res) => {
    try {
      const auth = await requireAdminAuth(req, res, true);
      if (!auth) return;
      const targetId = parsePositiveInt(req.params.id);
      if (!targetId) {
        res.status(400).json({ error: 'Invalid member identifier.' });
        return;
      }
      const result = await deleteMemberByAdminPg(targetId, auth.user.id);
      if (!result.deleted) {
        res.status(400).json({ error: result.reason ?? 'Unable to remove account.' });
        return;
      }
      res.json({ ok: true, id: targetId });
    } catch (error) {
      sendServerError(res, 'Unable to delete member account.', error);
    }
  });

  app.get('/api/admin/ratings', async (req, res) => {
    try {
      const auth = await requireAdminAuth(req, res, false);
      if (!auth) return;
      const items = await listAdminRatingsPg();
      res.json({ ratings: items });
    } catch (error) {
      sendServerError(res, 'Unable to load ratings ledger.', error);
    }
  });

  app.delete('/api/admin/ratings', async (req, res) => {
    try {
      const auth = await requireAdminAuth(req, res, true);
      if (!auth) return;
      const userId = parsePositiveInt(req.body?.userId);
      const movieId = parsePositiveInt(req.body?.movieId);
      if (!userId || !movieId) {
        res.status(400).json({ error: 'Valid userId and movieId are required.' });
        return;
      }
      await deleteRatingByAdminPg(userId, movieId);
      res.json({ ok: true, userId, movieId });
    } catch (error) {
      sendServerError(res, 'Unable to remove rating.', error);
    }
  });

  app.post('/api/admin/movies', async (req, res) => {
    try {
      const auth = await requireAdminAuth(req, res, true);
      if (!auth) return;
      const validated = validateAdminMoviePayload(req.body);
      if (!validated.ok) {
        res.status(400).json({ error: validated.error });
        return;
      }
      const movie = await createMovieByAdminPg(validated.data);
      res.status(201).json({ movie });
    } catch (error) {
      sendServerError(res, 'Unable to add film accession.', error);
    }
  });

  app.put('/api/admin/movies/:id', async (req, res) => {
    try {
      const auth = await requireAdminAuth(req, res, true);
      if (!auth) return;
      const movieId = parsePositiveInt(req.params.id);
      if (!movieId) {
        res.status(400).json({ error: 'Invalid film identifier.' });
        return;
      }
      const validated = validateAdminMoviePayload(req.body);
      if (!validated.ok) {
        res.status(400).json({ error: validated.error });
        return;
      }
      const movie = await updateMovieByAdminPg(movieId, validated.data);
      if (!movie) {
        res.status(404).json({ error: 'Film accession not found.' });
        return;
      }
      res.json({ movie });
    } catch (error) {
      sendServerError(res, 'Unable to update film accession.', error);
    }
  });

  app.delete('/api/admin/movies/:id', async (req, res) => {
    try {
      const auth = await requireAdminAuth(req, res, true);
      if (!auth) return;
      const movieId = parsePositiveInt(req.params.id);
      if (!movieId) {
        res.status(400).json({ error: 'Invalid film identifier.' });
        return;
      }
      const deleted = await deleteMovieByAdminPg(movieId);
      if (!deleted) {
        res.status(404).json({ error: 'Film accession not found.' });
        return;
      }
      res.json({ ok: true, id: movieId });
    } catch (error) {
      sendServerError(res, 'Unable to remove film accession.', error);
    }
  });

  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'Endpoint not found.' });
  });

  const httpServer = http.createServer(app);
  const publicDir = path.resolve(process.cwd(), 'public');
  const rootIndexHtml = path.resolve(process.cwd(), 'index.html');

  // Serve pure HTML5, CSS3, Vanilla JS modules, and archival imagery directly
  app.use('/src/assets/images', express.static(path.join(publicDir, 'assets', 'images')));
  app.use(express.static(publicDir, { index: false }));
  app.get('*', (_req, res) => {
    if (fs.existsSync(rootIndexHtml)) {
      res.sendFile(rootIndexHtml);
    } else {
      res.status(404).send('index.html not found.');
    }
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`watchlistd running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start watchlistd server:', err);
  process.exit(1);
});
