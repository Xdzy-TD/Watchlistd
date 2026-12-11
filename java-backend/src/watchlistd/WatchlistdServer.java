package watchlistd;

import com.sun.net.httpserver.Headers;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.SQLException;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Properties;
import java.util.concurrent.Executors;

/**
 * Pure JDK 17+ HttpServer for watchlistd (Zero Java Frameworks).
 * Serves the pure HTML5 / CSS3 / Vanilla JS frontend and exposes all REST API routes
 * backed by XAMPP MySQL via JDBC and Gemini Search-grounded AI via java.net.http.HttpClient.
 */
public final class WatchlistdServer {
    private final Database db;
    private final GeminiClient gemini;
    private final Path projectRoot;
    private final String envAdminUser;
    private final String envAdminPass;

    public WatchlistdServer(Database db, GeminiClient gemini, Path projectRoot, String envAdminUser, String envAdminPass) {
        this.db = db;
        this.gemini = gemini;
        this.projectRoot = projectRoot.toAbsolutePath().normalize();
        this.envAdminUser = envAdminUser;
        this.envAdminPass = envAdminPass;
    }

    public static void main(String[] args) throws Exception {
        Path cwd = Path.of("").toAbsolutePath().normalize();
        Path backendDir = Files.exists(cwd.resolve("src/watchlistd")) ? cwd : cwd.resolve("java-backend");
        Path projectRoot = Files.exists(backendDir.resolve("../index.html"))
                ? backendDir.getParent().normalize()
                : cwd;

        Properties cfg = loadConfig(backendDir.resolve("config.properties"));
        int port = parseInt(readSetting(cfg, "PORT", "8080"), 8080);
        String dbHost = readSetting(cfg, "DB_HOST", "127.0.0.1");
        int dbPort = parseInt(readSetting(cfg, "DB_PORT", "3306"), 3306);
        String dbName = readSetting(cfg, "DB_NAME", "watchlistd");
        String dbUser = readSetting(cfg, "DB_USER", "root");
        String dbPass = readSetting(cfg, "DB_PASSWORD", "");
        String geminiKey = readSetting(cfg, "GEMINI_API_KEY", "");
        String adminUser = readSetting(cfg, "ADMIN_USERNAME", "admin@adtu");
        String adminPass = readSetting(cfg, "ADMIN_PASSWORD", "");

        Path seedSql = backendDir.resolve("database/watchlistd_mysql.sql");
        Database database = new Database(dbHost, dbPort, dbName, dbUser, dbPass, seedSql);
        database.initializeAndSeed();

        GeminiClient geminiClient = new GeminiClient(geminiKey);
        WatchlistdServer app = new WatchlistdServer(database, geminiClient, projectRoot, adminUser, adminPass);

        HttpServer server = HttpServer.create(new InetSocketAddress("0.0.0.0", port), 0);
        server.setExecutor(Executors.newFixedThreadPool(16));
        server.createContext("/", app::dispatch);
        server.start();

        System.out.println("============================================================");
        System.out.println("  watchlistd (Pure Java JDK HttpServer + MySQL JDBC)");
        System.out.println("  Listening on: http://localhost:" + port);
        System.out.println("  MySQL Target: " + dbHost + ":" + dbPort + "/" + dbName);
        System.out.println("  Static Root : " + projectRoot);
        System.out.println("============================================================");
    }

    private void dispatch(HttpExchange ex) {
        try {
            addSecurityHeaders(ex);
            String path = ex.getRequestURI().getPath();
            String method = ex.getRequestMethod().toUpperCase();

            if (path.startsWith("/api/")) {
                if (path.startsWith("/api/admin")) {
                    ex.getResponseHeaders().set("Cache-Control", "no-store, no-cache, must-revalidate, private");
                    ex.getResponseHeaders().set("Pragma", "no-cache");
                }
                handleApi(ex, method, path);
            } else {
                serveStatic(ex, method, path);
            }
        } catch (IllegalArgumentException badReq) {
            sendJson(ex, 400, Map.of("error", badReq.getMessage()));
        } catch (SQLException sqlErr) {
            System.err.println("[DB ERROR] " + sqlErr.getMessage());
            sendJson(ex, 500, Map.of("error", "Database query failed. Verify XAMPP MySQL is running."));
        } catch (Exception err) {
            System.err.println("[SERVER ERROR] " + err.getMessage());
            sendJson(ex, 500, Map.of("error", "Internal server error."));
        }
    }

    @SuppressWarnings("unchecked")
    private void handleApi(HttpExchange ex, String method, String path) throws Exception {
        // Health
        if ("GET".equals(method) && "/api/health".equals(path)) {
            sendJson(ex, 200, Map.of("status", "ok", "service", "watchlistd-java"));
            return;
        }

        // --- Auth ---
        if ("GET".equals(method) && "/api/auth/me".equals(path)) {
            Database.SessionContext ctx = resolveAuth(ex);
            if (ctx == null) {
                Map<String, Object> empty = new LinkedHashMap<>();
                empty.put("user", null);
                empty.put("csrfToken", null);
                sendJson(ex, 200, empty);
                return;
            }
            sendJson(ex, 200, Map.of("user", ctx.user, "csrfToken", ctx.csrfToken));
            return;
        }

        if ("POST".equals(method) && "/api/auth/register".equals(path)) {
            Map<String, Object> body = readJsonBody(ex);
            String email = JsonUtil.asString(body.get("email"), "").trim().toLowerCase();
            String name = JsonUtil.asString(body.get("displayName"), "").trim();
            String pass = JsonUtil.asString(body.get("password"), "");
            boolean ageConfirmed = JsonUtil.asBoolean(body.get("ageConfirmed"), false);

            if (!SecurityUtil.isValidEmail(email)) { sendJson(ex, 400, Map.of("error", "Please provide a valid email address.")); return; }
            if (name.length() < 2) { sendJson(ex, 400, Map.of("error", "Display name must be at least 2 characters.")); return; }
            if (pass.length() < 8 || pass.length() > 128) { sendJson(ex, 400, Map.of("error", "Password must be 8 to 128 characters.")); return; }
            if (!ageConfirmed) { sendJson(ex, 400, Map.of("error", "Age or guardian consent confirmation is required.")); return; }
            if (db.findUserRowByEmail(email) != null) { sendJson(ex, 409, Map.of("error", "An account is already registered under this email.")); return; }

            Map<String, Object> user = db.createUser(email, name, SecurityUtil.hashPassword(pass), "member");
            issueSession(ex, 201, user);
            return;
        }

        if ("POST".equals(method) && "/api/auth/login".equals(path)) {
            Map<String, Object> body = readJsonBody(ex);
            String email = JsonUtil.asString(body.get("email"), "").trim().toLowerCase();
            String pass = JsonUtil.asString(body.get("password"), "");
            String ip = SecurityUtil.getClientIp(ex);

            if ((!SecurityUtil.isValidEmail(email) && !SecurityUtil.isValidAdminUsername(email)) || pass.isEmpty() || pass.length() > 128) {
                sendJson(ex, 400, Map.of("error", "Please provide your email and password."));
                return;
            }
            if (db.isLoginRateLimited(ip, email)) {
                sendJson(ex, 429, Map.of("error", "Too many failed sign-in attempts. Access is paused for 15 minutes."));
                return;
            }
            Map<String, Object> row = db.findUserRowByEmail(email);
            String storedHash = row != null ? JsonUtil.asString(row.get("_password_hash"), "") : "";
            if (row == null || !SecurityUtil.verifyPassword(pass, storedHash)) {
                db.recordFailedLogin(ip, email);
                sendJson(ex, 401, Map.of("error", "Invalid email or password."));
                return;
            }
            db.clearFailedLogins(ip, email);
            row.remove("_password_hash");
            issueSession(ex, 200, row);
            return;
        }

        if ("POST".equals(method) && ("/api/auth/logout".equals(path) || "/api/admin/logout".equals(path))) {
            Database.SessionContext ctx = resolveAuth(ex);
            if (ctx != null) {
                if (!SecurityUtil.verifyCsrf(ex, ctx.csrfToken)) {
                    sendJson(ex, 403, Map.of("error", "Invalid security token."));
                    return;
                }
                db.deleteSession(ctx.tokenHash);
            }
            SecurityUtil.clearSessionCookie(ex);
            sendJson(ex, 200, Map.of("ok", true));
            return;
        }

        if ("POST".equals(method) && "/api/auth/forgot-password".equals(path)) {
            Map<String, Object> body = readJsonBody(ex);
            String email = JsonUtil.asString(body.get("email"), "").trim().toLowerCase();
            if (!SecurityUtil.isValidEmail(email)) {
                sendJson(ex, 400, Map.of("error", "Please enter a valid email address."));
                return;
            }
            Map<String, Object> user = db.findUserRowByEmail(email);
            Map<String, Object> resp = new LinkedHashMap<>();
            resp.put("message", "If an account exists for that email address, a single-use recovery token has been issued.");
            if (user != null) {
                String raw = SecurityUtil.randomToken(24);
                db.createPasswordReset(JsonUtil.asInt(user.get("id"), 0), SecurityUtil.sha256Hex(raw), System.currentTimeMillis() + 3600_000L);
                resp.put("previewResetToken", raw);
            }
            sendJson(ex, 200, resp);
            return;
        }

        if ("POST".equals(method) && "/api/auth/reset-password".equals(path)) {
            Map<String, Object> body = readJsonBody(ex);
            String raw = JsonUtil.asString(body.get("token"), "").trim();
            String nextPass = JsonUtil.asString(body.get("newPassword"), "");
            if (raw.isEmpty() || nextPass.length() < 8 || nextPass.length() > 128) {
                sendJson(ex, 400, Map.of("error", "Provide a valid recovery token and password of at least 8 characters."));
                return;
            }
            boolean ok = db.consumePasswordReset(SecurityUtil.sha256Hex(raw), SecurityUtil.hashPassword(nextPass));
            if (!ok) {
                sendJson(ex, 400, Map.of("error", "This reset token is invalid, expired, or already used."));
                return;
            }
            sendJson(ex, 200, Map.of("message", "Your password has been updated. You may now sign in."));
            return;
        }

        // --- Catalogue, Detail & Ratings ---
        if ("GET".equals(method) && "/api/movies".equals(path)) {
            Database.SessionContext ctx = resolveAuth(ex);
            Map<String, String> q = parseQuery(ex.getRequestURI().getRawQuery());
            Map<String, Object> result = db.listMovies(
                    q.getOrDefault("q", ""),
                    q.getOrDefault("director", ""),
                    parseOptionalPosInt(q.get("genre")),
                    parseOptionalPosInt(q.get("year")),
                    parseOptionalPosInt(q.get("decade")),
                    q.getOrDefault("sort", "popularity"),
                    Math.max(1, parseInt(q.get("page"), 1)),
                    ctx != null ? JsonUtil.asInt(ctx.user.get("id"), 0) : null
            );
            sendJson(ex, 200, result);
            return;
        }

        if ("GET".equals(method) && (path.startsWith("/api/movie/") || "/api/movie".equals(path))) {
            Database.SessionContext ctx = resolveAuth(ex);
            String idStr = path.startsWith("/api/movie/") ? path.substring("/api/movie/".length()) : parseQuery(ex.getRequestURI().getRawQuery()).get("id");
            Integer id = parseOptionalPosInt(idStr);
            if (id == null) { sendJson(ex, 400, Map.of("error", "Invalid film identifier.")); return; }
            Map<String, Object> detail = db.getMovieDetail(id, ctx != null ? JsonUtil.asInt(ctx.user.get("id"), 0) : null);
            if (detail == null) { sendJson(ex, 404, Map.of("error", "Film not found in the archive.")); return; }
            sendJson(ex, 200, detail);
            return;
        }

        if ("POST".equals(method) && "/api/rate".equals(path)) {
            Database.SessionContext ctx = requireUser(ex, true);
            if (ctx == null) return;
            Map<String, Object> body = readJsonBody(ex);
            int movieId = JsonUtil.asInt(body.get("movieId"), 0);
            int rating = JsonUtil.asInt(body.get("rating"), 0);
            if (movieId <= 0 || rating < 1 || rating > 5) {
                sendJson(ex, 400, Map.of("error", "Provide a valid film ID and a 1-5 star rating."));
                return;
            }
            int cnt = db.upsertRating(JsonUtil.asInt(ctx.user.get("id"), 0), movieId, rating);
            if (cnt < 0) { sendJson(ex, 404, Map.of("error", "Film not found.")); return; }
            sendJson(ex, 200, Map.of("ok", true, "movieId", movieId, "rating", rating, "ratingsCount", cnt));
            return;
        }

        if ("POST".equals(method) && "/api/rate_delete".equals(path)) {
            Database.SessionContext ctx = requireUser(ex, true);
            if (ctx == null) return;
            Map<String, Object> body = readJsonBody(ex);
            int movieId = JsonUtil.asInt(body.get("movieId"), 0);
            if (movieId <= 0) { sendJson(ex, 400, Map.of("error", "Invalid film identifier.")); return; }
            int cnt = db.deleteRating(JsonUtil.asInt(ctx.user.get("id"), 0), movieId);
            sendJson(ex, 200, Map.of("ok", true, "movieId", movieId, "ratingsCount", cnt));
            return;
        }

        if ("GET".equals(method) && "/api/recommendations".equals(path)) {
            Database.SessionContext ctx = resolveAuth(ex);
            Integer uid = ctx != null ? JsonUtil.asInt(ctx.user.get("id"), 0) : null;
            sendJson(ex, 200, db.getRecommendationsData(uid));
            return;
        }

        if ("GET".equals(method) && "/api/my_ratings".equals(path)) {
            Database.SessionContext ctx = requireUser(ex, false);
            if (ctx == null) return;
            sendJson(ex, 200, Map.of("ratings", db.getUserRatings(JsonUtil.asInt(ctx.user.get("id"), 0))));
            return;
        }

        // --- Cinema Concierge (Search-Grounded Gemini) ---
        if ("GET".equals(method) && "/api/chat/history".equals(path)) {
            Database.SessionContext ctx = resolveAuth(ex);
            if (ctx == null) {
                sendJson(ex, 200, Map.of("messages", Collections.emptyList(), "persisted", false));
                return;
            }
            sendJson(ex, 200, Map.of("messages", db.getChatHistory(JsonUtil.asInt(ctx.user.get("id"), 0)), "persisted", true));
            return;
        }

        if ("DELETE".equals(method) && "/api/chat/history".equals(path)) {
            Database.SessionContext ctx = resolveAuth(ex);
            if (ctx != null) {
                if (!SecurityUtil.verifyCsrf(ex, ctx.csrfToken)) { sendJson(ex, 403, Map.of("error", "Invalid security token.")); return; }
                db.clearChatHistory(JsonUtil.asInt(ctx.user.get("id"), 0));
            }
            sendJson(ex, 200, Map.of("ok", true));
            return;
        }

        if ("POST".equals(method) && "/api/chat".equals(path)) {
            Map<String, Object> body = readJsonBody(ex);
            String message = JsonUtil.asString(body.get("message"), "").trim();
            if (message.isEmpty() || message.length() > 2000) {
                sendJson(ex, 400, Map.of("error", "Enter a cinema question under 2,000 characters."));
                return;
            }
            List<Map<String, Object>> history = body.get("history") instanceof List<?> l
                    ? (List<Map<String, Object>>) l
                    : Collections.emptyList();
            Map<String, Object> pageCtx = body.get("pageContext") instanceof Map<?, ?> m
                    ? (Map<String, Object>) m
                    : null;
            try {
                GeminiClient.ConciergeResult res = gemini.ask(history, message, pageCtx);
                Database.SessionContext ctx = resolveAuth(ex);
                if (ctx != null) {
                    db.saveChatExchange(JsonUtil.asInt(ctx.user.get("id"), 0), message, res.reply, res.sources);
                }
                sendJson(ex, 200, Map.of("reply", res.reply, "sources", res.sources, "persisted", ctx != null));
            } catch (GeminiClient.ServiceException ge) {
                sendJson(ex, ge.statusCode, Map.of("error", ge.getMessage()));
            }
            return;
        }

        if ("GET".equals(method) && "/api/export".equals(path)) {
            Database.SessionContext ctx = requireUser(ex, false);
            if (ctx == null) return;
            ex.getResponseHeaders().set("Content-Disposition", "attachment; filename=\"watchlistd-personal-data.json\"");
            sendJson(ex, 200, db.getExportData(ctx.user));
            return;
        }

        if ("POST".equals(method) && "/api/account_delete".equals(path)) {
            Database.SessionContext ctx = requireUser(ex, true);
            if (ctx == null) return;
            Map<String, Object> body = readJsonBody(ex);
            if (!"DELETE".equals(JsonUtil.asString(body.get("confirmation"), "").trim())) {
                sendJson(ex, 400, Map.of("error", "Type DELETE to confirm permanent account erasure."));
                return;
            }
            db.deleteUserAccount(JsonUtil.asInt(ctx.user.get("id"), 0), JsonUtil.asString(ctx.user.get("email"), ""));
            SecurityUtil.clearSessionCookie(ex);
            sendJson(ex, 200, Map.of("ok", true, "message", "Account permanently deleted."));
            return;
        }

        // --- Admin Console Routes ---
        if ("GET".equals(method) && "/api/admin/status".equals(path)) {
            boolean hasEnv = !envAdminPass.isBlank() && !envAdminPass.startsWith("CHANGE_ME");
            boolean initialized = db.hasAnyAdmin() || hasEnv;
            Database.SessionContext ctx = resolveAuth(ex);
            boolean isAdmin = ctx != null && "admin".equals(ctx.user.get("role"));
            Map<String, Object> resp = new LinkedHashMap<>();
            resp.put("initialized", initialized);
            resp.put("isAdmin", isAdmin);
            resp.put("username", isAdmin ? ctx.user.get("email") : null);
            sendJson(ex, 200, resp);
            return;
        }

        if ("POST".equals(method) && "/api/admin/bootstrap".equals(path)) {
            Map<String, Object> body = readJsonBody(ex);
            String username = JsonUtil.asString(body.get("username"), "").trim().toLowerCase();
            String password = JsonUtil.asString(body.get("password"), "");
            if (!SecurityUtil.isValidAdminUsername(username)) {
                sendJson(ex, 400, Map.of("error", "Enter a valid administrator username (e.g. admin@adtu)."));
                return;
            }
            if (password.length() < 8 || password.length() > 128) {
                sendJson(ex, 400, Map.of("error", "Administrator password must be 8 to 128 characters."));
                return;
            }
            Map<String, Object> created = db.bootstrapAdminAtomically(username, SecurityUtil.hashPassword(password));
            if (created == null) {
                sendJson(ex, 409, Map.of("error", "Administrator credentials have already been claimed."));
                return;
            }
            issueSession(ex, 201, created);
            return;
        }

        if ("POST".equals(method) && "/api/admin/login".equals(path)) {
            Map<String, Object> body = readJsonBody(ex);
            String username = JsonUtil.asString(body.get("username"), "").trim().toLowerCase();
            String password = JsonUtil.asString(body.get("password"), "");
            String ip = SecurityUtil.getClientIp(ex);
            String key = "admin:" + username;

            if (!SecurityUtil.isValidAdminUsername(username) || password.isEmpty() || password.length() > 128) {
                sendJson(ex, 400, Map.of("error", "Enter your administrator username and password."));
                return;
            }
            if (db.isLoginRateLimited(ip, key)) {
                sendJson(ex, 429, Map.of("error", "Too many failed administrator attempts. Please wait 15 minutes."));
                return;
            }

            Map<String, Object> admin = null;
            Map<String, Object> row = db.findUserRowByEmail(username);
            if (row != null && "admin".equals(row.get("role"))) {
                String stored = JsonUtil.asString(row.get("_password_hash"), "");
                if (SecurityUtil.verifyPassword(password, stored)) {
                    row.remove("_password_hash");
                    admin = row;
                }
            } else if (!envAdminPass.isBlank() && !envAdminPass.startsWith("CHANGE_ME") && !db.hasAnyAdmin()) {
                if (SecurityUtil.timingSafeEquals(username, envAdminUser.toLowerCase())
                        && SecurityUtil.timingSafeEquals(password, envAdminPass)) {
                    admin = db.bootstrapAdminAtomically(username, SecurityUtil.hashPassword(password));
                }
            }

            if (admin == null) {
                db.recordFailedLogin(ip, key);
                sendJson(ex, 401, Map.of("error", "Invalid administrator username or password."));
                return;
            }
            db.clearFailedLogins(ip, key);
            issueSession(ex, 200, admin);
            return;
        }

        if ("POST".equals(method) && "/api/admin/change-password".equals(path)) {
            Database.SessionContext ctx = requireAdmin(ex, true);
            if (ctx == null) return;
            Map<String, Object> body = readJsonBody(ex);
            String current = JsonUtil.asString(body.get("currentPassword"), "");
            String nextPass = JsonUtil.asString(body.get("newPassword"), "");
            if (nextPass.length() < 8 || nextPass.length() > 128) {
                sendJson(ex, 400, Map.of("error", "New password must be 8 to 128 characters."));
                return;
            }
            Map<String, Object> row = db.findUserRowByEmail(JsonUtil.asString(ctx.user.get("email"), ""));
            if (row == null || !SecurityUtil.verifyPassword(current, JsonUtil.asString(row.get("_password_hash"), ""))) {
                sendJson(ex, 401, Map.of("error", "Current password is incorrect."));
                return;
            }
            db.updateAdminPassword(JsonUtil.asInt(ctx.user.get("id"), 0), SecurityUtil.hashPassword(nextPass));
            String raw = SecurityUtil.randomToken(32);
            String csrf = SecurityUtil.randomToken(24);
            db.createSession(SecurityUtil.sha256Hex(raw), JsonUtil.asInt(ctx.user.get("id"), 0), csrf);
            SecurityUtil.setSessionCookie(ex, raw);
            sendJson(ex, 200, Map.of(
                    "ok", true,
                    "message", "Administrator password updated and prior sessions revoked.",
                    "csrfToken", csrf,
                    "sessionToken", raw
            ));
            return;
        }

        if ("GET".equals(method) && "/api/admin/overview".equals(path)) {
            if (requireAdmin(ex, false) == null) return;
            sendJson(ex, 200, db.getAdminOverview());
            return;
        }

        if ("GET".equals(method) && "/api/admin/users".equals(path)) {
            if (requireAdmin(ex, false) == null) return;
            sendJson(ex, 200, Map.of("users", db.listAdminUsers()));
            return;
        }

        if ("DELETE".equals(method) && path.startsWith("/api/admin/users/")) {
            Database.SessionContext ctx = requireAdmin(ex, true);
            if (ctx == null) return;
            Integer targetId = parseOptionalPosInt(path.substring("/api/admin/users/".length()));
            if (targetId == null || !db.deleteMemberByAdmin(targetId, JsonUtil.asInt(ctx.user.get("id"), 0))) {
                sendJson(ex, 400, Map.of("error", "Unable to remove account."));
                return;
            }
            sendJson(ex, 200, Map.of("ok", true, "id", targetId));
            return;
        }

        if ("GET".equals(method) && "/api/admin/ratings".equals(path)) {
            if (requireAdmin(ex, false) == null) return;
            sendJson(ex, 200, Map.of("ratings", db.listAdminRatings()));
            return;
        }

        if ("DELETE".equals(method) && "/api/admin/ratings".equals(path)) {
            if (requireAdmin(ex, true) == null) return;
            Map<String, Object> body = readJsonBody(ex);
            int uid = JsonUtil.asInt(body.get("userId"), 0);
            int mid = JsonUtil.asInt(body.get("movieId"), 0);
            if (uid <= 0 || mid <= 0) { sendJson(ex, 400, Map.of("error", "Valid userId and movieId required.")); return; }
            db.deleteRatingByAdmin(uid, mid);
            sendJson(ex, 200, Map.of("ok", true, "userId", uid, "movieId", mid));
            return;
        }

        if ("POST".equals(method) && "/api/admin/movies".equals(path)) {
            if (requireAdmin(ex, true) == null) return;
            Map<String, Object> body = readJsonBody(ex);
            if (JsonUtil.asString(body.get("title"), "").isBlank() || JsonUtil.asString(body.get("director"), "").isBlank()) {
                sendJson(ex, 400, Map.of("error", "Film title and director are required."));
                return;
            }
            sendJson(ex, 201, Map.of("movie", db.createMovie(body)));
            return;
        }

        if ("PUT".equals(method) && path.startsWith("/api/admin/movies/")) {
            if (requireAdmin(ex, true) == null) return;
            Integer id = parseOptionalPosInt(path.substring("/api/admin/movies/".length()));
            if (id == null) { sendJson(ex, 400, Map.of("error", "Invalid film ID.")); return; }
            Map<String, Object> updated = db.updateMovie(id, readJsonBody(ex));
            if (updated == null) { sendJson(ex, 404, Map.of("error", "Film not found.")); return; }
            sendJson(ex, 200, Map.of("movie", updated));
            return;
        }

        if ("DELETE".equals(method) && path.startsWith("/api/admin/movies/")) {
            if (requireAdmin(ex, true) == null) return;
            Integer id = parseOptionalPosInt(path.substring("/api/admin/movies/".length()));
            if (id == null || !db.deleteMovie(id)) { sendJson(ex, 404, Map.of("error", "Film not found.")); return; }
            sendJson(ex, 200, Map.of("ok", true, "id", id));
            return;
        }

        sendJson(ex, 404, Map.of("error", "Endpoint not found."));
    }

    // -------------------------------------------------------------------------
    // Static Frontend Serving (index.html + public/ CSS, JS, Images)
    // -------------------------------------------------------------------------
    private void serveStatic(HttpExchange ex, String method, String rawPath) throws IOException {
        if (!"GET".equals(method) && !"HEAD".equals(method)) {
            sendJson(ex, 405, Map.of("error", "Method not allowed."));
            return;
        }
        String clean = rawPath == null || "/".equals(rawPath) ? "/index.html" : rawPath;
        if (clean.startsWith("/src/assets/images/")) {
            clean = clean.replace("/src/assets/images/", "/assets/images/");
        }

        Path publicDir = projectRoot.resolve("public").normalize();
        Path target = "/index.html".equals(clean)
                ? projectRoot.resolve("index.html").normalize()
                : publicDir.resolve(clean.substring(1)).normalize();

        boolean allowed = target.equals(projectRoot.resolve("index.html").normalize())
                || target.startsWith(publicDir);

        if (!allowed || !Files.exists(target) || Files.isDirectory(target)) {
            // SPA fallback to pure HTML5 index.html
            target = projectRoot.resolve("index.html").normalize();
        }

        byte[] bytes = Files.readAllBytes(target);
        ex.getResponseHeaders().set("Content-Type", contentTypeFor(target.getFileName().toString()));
        ex.sendResponseHeaders(200, "HEAD".equals(method) ? -1 : bytes.length);
        if (!"HEAD".equals(method)) {
            try (OutputStream os = ex.getResponseBody()) {
                os.write(bytes);
            }
        } else {
            ex.close();
        }
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------
    private Database.SessionContext resolveAuth(HttpExchange ex) throws SQLException {
        return db.resolveSession(SecurityUtil.extractSessionToken(ex));
    }

    private Database.SessionContext requireUser(HttpExchange ex, boolean checkCsrf) throws SQLException {
        Database.SessionContext ctx = resolveAuth(ex);
        if (ctx == null) { sendJson(ex, 401, Map.of("error", "Authentication required.")); return null; }
        if (checkCsrf && !SecurityUtil.verifyCsrf(ex, ctx.csrfToken)) {
            sendJson(ex, 403, Map.of("error", "Invalid security token."));
            return null;
        }
        return ctx;
    }

    private Database.SessionContext requireAdmin(HttpExchange ex, boolean checkCsrf) throws SQLException {
        Database.SessionContext ctx = resolveAuth(ex);
        if (ctx == null) { sendJson(ex, 401, Map.of("error", "Administrator sign-in required.")); return null; }
        if (!"admin".equals(ctx.user.get("role"))) {
            sendJson(ex, 403, Map.of("error", "Access denied. Restricted to archive administrators."));
            return null;
        }
        if (checkCsrf && !SecurityUtil.verifyCsrf(ex, ctx.csrfToken)) {
            sendJson(ex, 403, Map.of("error", "Invalid security token."));
            return null;
        }
        return ctx;
    }

    private void issueSession(HttpExchange ex, int status, Map<String, Object> user) throws SQLException {
        String raw = SecurityUtil.randomToken(32);
        String csrf = SecurityUtil.randomToken(24);
        db.createSession(SecurityUtil.sha256Hex(raw), JsonUtil.asInt(user.get("id"), 0), csrf);
        SecurityUtil.setSessionCookie(ex, raw);
        sendJson(ex, status, Map.of("user", user, "csrfToken", csrf, "sessionToken", raw));
    }

    private Map<String, Object> readJsonBody(HttpExchange ex) throws IOException {
        try (InputStream is = ex.getRequestBody()) {
            byte[] data = is.readNBytes(65536);
            String raw = new String(data, StandardCharsets.UTF_8);
            return JsonUtil.parseObject(raw);
        }
    }

    private static void addSecurityHeaders(HttpExchange ex) {
        Headers h = ex.getResponseHeaders();
        h.set("X-Content-Type-Options", "nosniff");
        h.set("Referrer-Policy", "strict-origin-when-cross-origin");
        h.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
        h.set("Content-Security-Policy",
                "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
                        + "font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: https:; connect-src 'self'; object-src 'none'; base-uri 'self'");
    }

    private static void sendJson(HttpExchange ex, int status, Object payload) {
        try {
            byte[] bytes = JsonUtil.stringify(payload).getBytes(StandardCharsets.UTF_8);
            ex.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
            ex.sendResponseHeaders(status, bytes.length);
            try (OutputStream os = ex.getResponseBody()) {
                os.write(bytes);
            }
        } catch (IOException ignored) {}
    }

    private static Map<String, String> parseQuery(String raw) {
        Map<String, String> map = new LinkedHashMap<>();
        if (raw == null || raw.isBlank()) return map;
        for (String pair : raw.split("&")) {
            int eq = pair.indexOf('=');
            if (eq > 0) {
                String k = URLDecoder.decode(pair.substring(0, eq), StandardCharsets.UTF_8);
                String v = URLDecoder.decode(pair.substring(eq + 1), StandardCharsets.UTF_8);
                map.put(k, v);
            }
        }
        return map;
    }

    private static Integer parseOptionalPosInt(String s) {
        if (s == null || s.isBlank()) return null;
        try {
            int n = Integer.parseInt(s.trim());
            return n > 0 ? n : null;
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private static int parseInt(String s, int fallback) {
        if (s == null || s.isBlank()) return fallback;
        try { return Integer.parseInt(s.trim()); } catch (NumberFormatException e) { return fallback; }
    }

    private static Properties loadConfig(Path path) {
        Properties props = new Properties();
        if (Files.exists(path)) {
            try (InputStream is = Files.newInputStream(path)) {
                props.load(is);
            } catch (IOException ignored) {}
        }
        return props;
    }

    private static String readSetting(Properties props, String key, String fallback) {
        String env = System.getenv(key);
        if (env != null && !env.isBlank()) return env.trim();
        String prop = props.getProperty(key);
        if (prop != null && !prop.isBlank()) return prop.trim();
        return fallback;
    }

    private static String contentTypeFor(String name) {
        String lower = name.toLowerCase();
        if (lower.endsWith(".html")) return "text/html; charset=utf-8";
        if (lower.endsWith(".css")) return "text/css; charset=utf-8";
        if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "application/javascript; charset=utf-8";
        if (lower.endsWith(".json")) return "application/json; charset=utf-8";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".ico")) return "image/x-icon";
        return "application/octet-stream";
    }
}
