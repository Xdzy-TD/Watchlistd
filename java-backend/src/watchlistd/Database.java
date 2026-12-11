package watchlistd;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Pure JDBC MySQL / MariaDB Data Access Layer (XAMPP phpMyAdmin Compatible).
 * Every SQL statement uses parameterized PreparedStatement bindings.
 */
public final class Database {
    private final String host;
    private final int port;
    private final String dbName;
    private final String user;
    private final String password;
    private final Path seedSqlPath;

    public Database(String host, int port, String dbName, String user, String password, Path seedSqlPath) {
        this.host = host;
        this.port = port;
        this.dbName = dbName;
        this.user = user;
        this.password = password;
        this.seedSqlPath = seedSqlPath;
    }

    public Connection getConnection() throws SQLException {
        String url = "jdbc:mysql://" + host + ":" + port + "/" + dbName
                + "?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC&characterEncoding=utf8mb4";
        return DriverManager.getConnection(url, user, password);
    }

    public void initializeAndSeed() throws SQLException, IOException {
        // Ensure database exists first (helpful on fresh XAMPP installations)
        String rootUrl = "jdbc:mysql://" + host + ":" + port + "/"
                + "?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC&characterEncoding=utf8mb4";
        try (Connection rootConn = DriverManager.getConnection(rootUrl, user, password);
             Statement st = rootConn.createStatement()) {
            st.execute("CREATE DATABASE IF NOT EXISTS `" + dbName.replace("`", "") + "` "
                    + "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
        }

        try (Connection conn = getConnection()) {
            ensureSchema(conn);
            int movieCount = countTable(conn, "movies");
            if (movieCount == 0 && seedSqlPath != null && Files.exists(seedSqlPath)) {
                System.out.println("[watchlistd] Seeding 14 genres & 216 films into MySQL from " + seedSqlPath);
                runSeedDump(conn, seedSqlPath);
            }
        }
    }

    private void ensureSchema(Connection conn) throws SQLException {
        String[] ddl = {
            """
            CREATE TABLE IF NOT EXISTS users (
              id INT UNSIGNED NOT NULL AUTO_INCREMENT,
              firebase_uid VARCHAR(190) NULL UNIQUE,
              auth_provider VARCHAR(32) NOT NULL DEFAULT 'password',
              email VARCHAR(190) NOT NULL UNIQUE,
              password_hash VARCHAR(255) NOT NULL DEFAULT '',
              display_name VARCHAR(120) NOT NULL,
              role VARCHAR(16) NOT NULL DEFAULT 'member',
              email_verified TINYINT(1) NOT NULL DEFAULT 0,
              is_16_plus TINYINT(1) NOT NULL DEFAULT 1,
              created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
              PRIMARY KEY (id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """,
            """
            CREATE TABLE IF NOT EXISTS genres (
              id INT UNSIGNED NOT NULL,
              tmdb_id INT NOT NULL UNIQUE,
              name VARCHAR(120) NOT NULL,
              PRIMARY KEY (id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """,
            """
            CREATE TABLE IF NOT EXISTS movies (
              id INT UNSIGNED NOT NULL AUTO_INCREMENT,
              tmdb_id INT NOT NULL UNIQUE,
              title VARCHAR(255) NOT NULL,
              overview TEXT NOT NULL,
              release_year INT NOT NULL,
              director VARCHAR(180) NOT NULL,
              runtime_min INT NOT NULL,
              country VARCHAR(120) NOT NULL,
              poster_path VARCHAR(512) NULL,
              vote_avg DOUBLE NOT NULL,
              vote_count INT NOT NULL,
              popularity DOUBLE NOT NULL,
              motif VARCHAR(64) NOT NULL,
              palette_json VARCHAR(255) NOT NULL,
              visual_note TEXT NOT NULL,
              updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
              PRIMARY KEY (id),
              INDEX idx_movies_title (title(190)),
              INDEX idx_movies_director (director(180)),
              INDEX idx_movies_year (release_year),
              INDEX idx_movies_popularity (popularity)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """,
            """
            CREATE TABLE IF NOT EXISTS movie_genres (
              movie_id INT UNSIGNED NOT NULL,
              genre_id INT UNSIGNED NOT NULL,
              PRIMARY KEY (movie_id, genre_id),
              INDEX idx_movie_genres_genre (genre_id),
              CONSTRAINT fk_mg_movie FOREIGN KEY (movie_id) REFERENCES movies (id) ON DELETE CASCADE,
              CONSTRAINT fk_mg_genre FOREIGN KEY (genre_id) REFERENCES genres (id) ON DELETE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """,
            """
            CREATE TABLE IF NOT EXISTS ratings (
              user_id INT UNSIGNED NOT NULL,
              movie_id INT UNSIGNED NOT NULL,
              rating TINYINT UNSIGNED NOT NULL,
              created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
              updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
              PRIMARY KEY (user_id, movie_id),
              INDEX idx_ratings_movie (movie_id),
              CONSTRAINT fk_ratings_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
              CONSTRAINT fk_ratings_movie FOREIGN KEY (movie_id) REFERENCES movies (id) ON DELETE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """,
            """
            CREATE TABLE IF NOT EXISTS chat_messages (
              id INT UNSIGNED NOT NULL AUTO_INCREMENT,
              user_id INT UNSIGNED NOT NULL,
              role VARCHAR(16) NOT NULL,
              content TEXT NOT NULL,
              sources_json TEXT NOT NULL,
              created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
              PRIMARY KEY (id),
              INDEX idx_chat_messages_user (user_id, created_at),
              CONSTRAINT fk_chat_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """,
            """
            CREATE TABLE IF NOT EXISTS sessions (
              token_hash CHAR(64) NOT NULL,
              user_id INT UNSIGNED NOT NULL,
              csrf_token CHAR(64) NOT NULL,
              created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
              expires_at DATETIME NOT NULL,
              PRIMARY KEY (token_hash),
              INDEX idx_sessions_user (user_id),
              CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """,
            """
            CREATE TABLE IF NOT EXISTS login_attempts (
              ip VARCHAR(45) NOT NULL,
              email VARCHAR(145) NOT NULL,
              attempts INT NOT NULL DEFAULT 0,
              locked_until BIGINT NULL,
              updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
              PRIMARY KEY (ip, email)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """,
            """
            CREATE TABLE IF NOT EXISTS password_resets (
              token_hash CHAR(64) NOT NULL,
              user_id INT UNSIGNED NOT NULL,
              expires_at BIGINT NOT NULL,
              used TINYINT(1) NOT NULL DEFAULT 0,
              PRIMARY KEY (token_hash),
              CONSTRAINT fk_resets_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """
        };
        try (Statement st = conn.createStatement()) {
            for (String sql : ddl) {
                st.execute(sql);
            }
        }
    }

    private void runSeedDump(Connection conn, Path sqlFile) throws SQLException, IOException {
        String content = Files.readString(sqlFile, StandardCharsets.UTF_8);
        StringBuilder current = new StringBuilder();
        boolean inString = false;
        try (Statement st = conn.createStatement()) {
            for (int i = 0; i < content.length(); i++) {
                char c = content.charAt(i);
                if (c == '\'' && (i == 0 || content.charAt(i - 1) != '\\')) {
                    if (inString && i + 1 < content.length() && content.charAt(i + 1) == '\'') {
                        current.append("''");
                        i++;
                        continue;
                    }
                    inString = !inString;
                }
                if (!inString && c == '-' && i + 1 < content.length() && content.charAt(i + 1) == '-') {
                    while (i < content.length() && content.charAt(i) != '\n') i++;
                    continue;
                }
                if (!inString && c == ';') {
                    String stmt = current.toString().trim();
                    current.setLength(0);
                    if (stmt.isEmpty()) continue;
                    String upper = stmt.toUpperCase();
                    if (upper.startsWith("INSERT INTO `GENRES`")
                            || upper.startsWith("INSERT INTO `MOVIES`")
                            || upper.startsWith("INSERT INTO `MOVIE_GENRES`")
                            || upper.startsWith("INSERT INTO GENRES")
                            || upper.startsWith("INSERT INTO MOVIES")
                            || upper.startsWith("INSERT INTO MOVIE_GENRES")) {
                        st.execute(stmt);
                    }
                } else {
                    current.append(c);
                }
            }
        }
    }

    private int countTable(Connection conn, String table) throws SQLException {
        try (Statement st = conn.createStatement();
             ResultSet rs = st.executeQuery("SELECT COUNT(*) FROM " + table)) {
            return rs.next() ? rs.getInt(1) : 0;
        }
    }

    // -------------------------------------------------------------------------
    // Auth & Session Methods
    // -------------------------------------------------------------------------
    public static final class SessionContext {
        public final Map<String, Object> user;
        public final String csrfToken;
        public final String tokenHash;

        public SessionContext(Map<String, Object> user, String csrfToken, String tokenHash) {
            this.user = user;
            this.csrfToken = csrfToken;
            this.tokenHash = tokenHash;
        }
    }

    public SessionContext resolveSession(String rawToken) throws SQLException {
        if (rawToken == null || rawToken.isBlank()) return null;
        String hash = SecurityUtil.sha256Hex(rawToken);
        String sql = """
            SELECT s.csrf_token, s.expires_at, u.id, u.email, u.display_name, u.role,
                   u.email_verified, u.created_at, u.auth_provider,
                   (SELECT COUNT(*) FROM ratings r WHERE r.user_id = u.id) AS ratings_count
            FROM sessions s
            JOIN users u ON u.id = s.user_id
            WHERE s.token_hash = ?
            LIMIT 1
            """;
        try (Connection conn = getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, hash);
            try (ResultSet rs = ps.executeQuery()) {
                if (!rs.next()) return null;
                Timestamp exp = rs.getTimestamp("expires_at");
                if (exp != null && exp.toInstant().isBefore(Instant.now())) {
                    deleteSession(hash);
                    return null;
                }
                Map<String, Object> user = formatUser(rs);
                return new SessionContext(user, rs.getString("csrf_token"), hash);
            }
        }
    }

    public void createSession(String tokenHash, int userId, String csrfToken) throws SQLException {
        Timestamp exp = Timestamp.from(Instant.now().plusMillis(SecurityUtil.SESSION_TTL_MS));
        String sql = "INSERT INTO sessions (token_hash, user_id, csrf_token, expires_at) VALUES (?, ?, ?, ?)";
        try (Connection conn = getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, tokenHash);
            ps.setInt(2, userId);
            ps.setString(3, csrfToken);
            ps.setTimestamp(4, exp);
            ps.executeUpdate();
        }
    }

    public void deleteSession(String tokenHash) throws SQLException {
        try (Connection conn = getConnection();
             PreparedStatement ps = conn.prepareStatement("DELETE FROM sessions WHERE token_hash = ?")) {
            ps.setString(1, tokenHash);
            ps.executeUpdate();
        }
    }

    public Map<String, Object> findUserRowByEmail(String email) throws SQLException {
        String sql = """
            SELECT u.id, u.email, u.password_hash, u.display_name, u.role,
                   u.email_verified, u.created_at, u.auth_provider,
                   (SELECT COUNT(*) FROM ratings r WHERE r.user_id = u.id) AS ratings_count
            FROM users u WHERE LOWER(u.email) = LOWER(?) LIMIT 1
            """;
        try (Connection conn = getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, email.trim());
            try (ResultSet rs = ps.executeQuery()) {
                if (!rs.next()) return null;
                Map<String, Object> map = formatUser(rs);
                map.put("_password_hash", rs.getString("password_hash"));
                return map;
            }
        }
    }

    public Map<String, Object> createUser(String email, String displayName, String passwordHash, String role) throws SQLException {
        String sql = "INSERT INTO users (email, display_name, password_hash, role, auth_provider, email_verified, is_16_plus) "
                + "VALUES (?, ?, ?, ?, 'password', ?, 1)";
        try (Connection conn = getConnection();
             PreparedStatement ps = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            ps.setString(1, email.trim().toLowerCase());
            ps.setString(2, displayName.trim());
            ps.setString(3, passwordHash);
            ps.setString(4, role);
            ps.setInt(5, "admin".equals(role) ? 1 : 0);
            ps.executeUpdate();
            try (ResultSet keys = ps.getGeneratedKeys()) {
                int id = keys.next() ? keys.getInt(1) : 0;
                Map<String, Object> user = new LinkedHashMap<>();
                user.put("id", id);
                user.put("email", email.trim().toLowerCase());
                user.put("display_name", displayName.trim());
                user.put("role", role);
                user.put("email_verified_at", "admin".equals(role) ? Instant.now().toString() : null);
                user.put("created_at", Instant.now().toString());
                user.put("ratings_count", 0);
                user.put("auth_provider", "password");
                return user;
            }
        }
    }

    public boolean isLoginRateLimited(String ip, String email) throws SQLException {
        String sql = "SELECT attempts, locked_until FROM login_attempts WHERE ip = ? AND email = ? LIMIT 1";
        try (Connection conn = getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, truncate(ip, 45));
            ps.setString(2, truncate(email.toLowerCase(), 145));
            try (ResultSet rs = ps.executeQuery()) {
                if (!rs.next()) return false;
                long lockedUntil = rs.getLong("locked_until");
                return !rs.wasNull() && lockedUntil > System.currentTimeMillis();
            }
        }
    }

    public void recordFailedLogin(String ip, String email) throws SQLException {
        String cleanIp = truncate(ip, 45);
        String cleanEmail = truncate(email.toLowerCase(), 145);
        int currentAttempts = 0;
        try (Connection conn = getConnection()) {
            try (PreparedStatement ps = conn.prepareStatement(
                    "SELECT attempts FROM login_attempts WHERE ip = ? AND email = ?")) {
                ps.setString(1, cleanIp);
                ps.setString(2, cleanEmail);
                try (ResultSet rs = ps.executeQuery()) {
                    if (rs.next()) currentAttempts = rs.getInt(1);
                }
            }
            int next = currentAttempts + 1;
            Long lockUntil = next >= 5 ? System.currentTimeMillis() + (15L * 60 * 1000) : null;
            String upsert = """
                INSERT INTO login_attempts (ip, email, attempts, locked_until, updated_at)
                VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
                ON DUPLICATE KEY UPDATE attempts = VALUES(attempts), locked_until = VALUES(locked_until), updated_at = CURRENT_TIMESTAMP
                """;
            try (PreparedStatement ps = conn.prepareStatement(upsert)) {
                ps.setString(1, cleanIp);
                ps.setString(2, cleanEmail);
                ps.setInt(3, next);
                if (lockUntil == null) ps.setNull(4, java.sql.Types.BIGINT);
                else ps.setLong(4, lockUntil);
                ps.executeUpdate();
            }
        }
    }

    public void clearFailedLogins(String ip, String email) throws SQLException {
        try (Connection conn = getConnection();
             PreparedStatement ps = conn.prepareStatement("DELETE FROM login_attempts WHERE ip = ? AND email = ?")) {
            ps.setString(1, truncate(ip, 45));
            ps.setString(2, truncate(email.toLowerCase(), 145));
            ps.executeUpdate();
        }
    }

    public void createPasswordReset(int userId, String tokenHash, long expiresAt) throws SQLException {
        String sql = "INSERT INTO password_resets (token_hash, user_id, expires_at, used) VALUES (?, ?, ?, 0)";
        try (Connection conn = getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, tokenHash);
            ps.setInt(2, userId);
            ps.setLong(3, expiresAt);
            ps.executeUpdate();
        }
    }

    public boolean consumePasswordReset(String tokenHash, String newPasswordHash) throws SQLException {
        try (Connection conn = getConnection()) {
            conn.setAutoCommit(false);
            try {
                int userId = -1;
                try (PreparedStatement ps = conn.prepareStatement(
                        "SELECT user_id, expires_at, used FROM password_resets WHERE token_hash = ? FOR UPDATE")) {
                    ps.setString(1, tokenHash);
                    try (ResultSet rs = ps.executeQuery()) {
                        if (!rs.next()) { conn.rollback(); return false; }
                        if (rs.getInt("used") != 0 || rs.getLong("expires_at") < System.currentTimeMillis()) {
                            conn.rollback();
                            return false;
                        }
                        userId = rs.getInt("user_id");
                    }
                }
                try (PreparedStatement ps = conn.prepareStatement("UPDATE users SET password_hash = ? WHERE id = ?")) {
                    ps.setString(1, newPasswordHash);
                    ps.setInt(2, userId);
                    ps.executeUpdate();
                }
                try (PreparedStatement ps = conn.prepareStatement("UPDATE password_resets SET used = 1 WHERE token_hash = ?")) {
                    ps.setString(1, tokenHash);
                    ps.executeUpdate();
                }
                try (PreparedStatement ps = conn.prepareStatement("DELETE FROM sessions WHERE user_id = ?")) {
                    ps.setInt(1, userId);
                    ps.executeUpdate();
                }
                conn.commit();
                return true;
            } catch (SQLException ex) {
                conn.rollback();
                throw ex;
            } finally {
                conn.setAutoCommit(true);
            }
        }
    }

    public boolean hasAnyAdmin() throws SQLException {
        try (Connection conn = getConnection();
             Statement st = conn.createStatement();
             ResultSet rs = st.executeQuery("SELECT COUNT(*) FROM users WHERE role = 'admin'")) {
            return rs.next() && rs.getInt(1) > 0;
        }
    }

    public Map<String, Object> bootstrapAdminAtomically(String username, String passwordHash) throws SQLException {
        try (Connection conn = getConnection()) {
            conn.setAutoCommit(false);
            try {
                try (Statement st = conn.createStatement();
                     ResultSet rs = st.executeQuery("SELECT COUNT(*) FROM users WHERE role = 'admin' FOR UPDATE")) {
                    if (rs.next() && rs.getInt(1) > 0) {
                        conn.rollback();
                        return null;
                    }
                }
                String upsert = """
                    INSERT INTO users (email, display_name, password_hash, role, auth_provider, email_verified, is_16_plus)
                    VALUES (?, 'Archive Administrator', ?, 'admin', 'password', 1, 1)
                    ON DUPLICATE KEY UPDATE role = 'admin', password_hash = VALUES(password_hash), email_verified = 1
                    """;
                try (PreparedStatement ps = conn.prepareStatement(upsert)) {
                    ps.setString(1, username.toLowerCase());
                    ps.setString(2, passwordHash);
                    ps.executeUpdate();
                }
                conn.commit();
            } catch (SQLException ex) {
                conn.rollback();
                throw ex;
            } finally {
                conn.setAutoCommit(true);
            }
        }
        Map<String, Object> admin = findUserRowByEmail(username);
        if (admin != null) admin.remove("_password_hash");
        return admin;
    }

    public void updateAdminPassword(int userId, String newPasswordHash) throws SQLException {
        try (Connection conn = getConnection()) {
            conn.setAutoCommit(false);
            try {
                try (PreparedStatement ps = conn.prepareStatement(
                        "UPDATE users SET password_hash = ? WHERE id = ? AND role = 'admin'")) {
                    ps.setString(1, newPasswordHash);
                    ps.setInt(2, userId);
                    ps.executeUpdate();
                }
                try (PreparedStatement ps = conn.prepareStatement("DELETE FROM sessions WHERE user_id = ?")) {
                    ps.setInt(1, userId);
                    ps.executeUpdate();
                }
                conn.commit();
            } catch (SQLException ex) {
                conn.rollback();
                throw ex;
            } finally {
                conn.setAutoCommit(true);
            }
        }
    }

    public void deleteUserAccount(int userId, String email) throws SQLException {
        try (Connection conn = getConnection()) {
            try (PreparedStatement ps = conn.prepareStatement("DELETE FROM login_attempts WHERE email = ?")) {
                ps.setString(1, truncate(email.toLowerCase(), 145));
                ps.executeUpdate();
            }
            try (PreparedStatement ps = conn.prepareStatement("DELETE FROM users WHERE id = ?")) {
                ps.setInt(1, userId);
                ps.executeUpdate();
            }
        }
    }

    // -------------------------------------------------------------------------
    // Catalogue, Detail & Ratings Methods
    // -------------------------------------------------------------------------
    public Map<String, Object> listMovies(
            String q, String director, Integer genreId, Integer year, Integer decade,
            String sort, int page, Integer userId
    ) throws SQLException {
        int perPage = 24;
        StringBuilder where = new StringBuilder(" WHERE 1=1 ");
        List<Object> params = new ArrayList<>();

        if (q != null && !q.isBlank()) {
            where.append(" AND (m.title LIKE ? OR m.director LIKE ? OR m.overview LIKE ?) ");
            String pat = "%" + q.trim() + "%";
            params.add(pat);
            params.add(pat);
            params.add(pat);
        }
        if (director != null && !director.isBlank()) {
            where.append(" AND m.director = ? ");
            params.add(director.trim());
        }
        if (genreId != null) {
            where.append(" AND EXISTS (SELECT 1 FROM movie_genres mg WHERE mg.movie_id = m.id AND mg.genre_id = ?) ");
            params.add(genreId);
        }
        if (year != null) {
            where.append(" AND m.release_year = ? ");
            params.add(year);
        } else if (decade != null) {
            where.append(" AND m.release_year >= ? AND m.release_year < ? ");
            params.add(decade);
            params.add(decade + 10);
        }

        String orderSql = switch (sort == null ? "popularity" : sort) {
            case "rating" -> " ORDER BY m.vote_avg DESC, m.vote_count DESC, m.id ASC ";
            case "newest" -> " ORDER BY m.release_year DESC, m.popularity DESC, m.id ASC ";
            case "oldest" -> " ORDER BY m.release_year ASC, m.popularity DESC, m.id ASC ";
            case "title" -> " ORDER BY m.title ASC, m.id ASC ";
            default -> " ORDER BY m.popularity DESC, m.vote_avg DESC, m.id ASC ";
        };

        try (Connection conn = getConnection()) {
            int total = 0;
            try (PreparedStatement ps = conn.prepareStatement("SELECT COUNT(*) FROM movies m " + where)) {
                bindParams(ps, params);
                try (ResultSet rs = ps.executeQuery()) {
                    if (rs.next()) total = rs.getInt(1);
                }
            }

            int totalPages = Math.max(1, (int) Math.ceil((double) total / perPage));
            int safePage = Math.min(Math.max(1, page), totalPages);
            int offset = (safePage - 1) * perPage;

            List<Map<String, Object>> rawMovies = new ArrayList<>();
            String pageSql = "SELECT m.* FROM movies m " + where + orderSql + " LIMIT ? OFFSET ?";
            try (PreparedStatement ps = conn.prepareStatement(pageSql)) {
                List<Object> pageParams = new ArrayList<>(params);
                pageParams.add(perPage);
                pageParams.add(offset);
                bindParams(ps, pageParams);
                try (ResultSet rs = ps.executeQuery()) {
                    while (rs.next()) rawMovies.add(readMovieRow(rs));
                }
            }

            List<Map<String, Object>> allGenres = listGenres(conn);
            hydrateMovies(conn, rawMovies, allGenres, userId);

            List<Map<String, Object>> directors = new ArrayList<>();
            try (Statement st = conn.createStatement();
                 ResultSet rs = st.executeQuery(
                         "SELECT director, COUNT(*) AS cnt FROM movies GROUP BY director ORDER BY LOWER(director) ASC")) {
                while (rs.next()) {
                    Map<String, Object> d = new LinkedHashMap<>();
                    d.put("name", rs.getString("director"));
                    d.put("count", rs.getInt("cnt"));
                    directors.add(d);
                }
            }

            List<Integer> years = new ArrayList<>();
            try (Statement st = conn.createStatement();
                 ResultSet rs = st.executeQuery("SELECT DISTINCT release_year FROM movies ORDER BY release_year DESC")) {
                while (rs.next()) years.add(rs.getInt(1));
            }

            Map<String, Object> out = new LinkedHashMap<>();
            out.put("movies", rawMovies);
            out.put("total", total);
            out.put("page", safePage);
            out.put("perPage", perPage);
            out.put("totalPages", totalPages);
            out.put("genres", allGenres);
            out.put("directors", directors);
            out.put("years", years);
            return out;
        }
    }

    public Map<String, Object> getMovieDetail(int id, Integer userId) throws SQLException {
        try (Connection conn = getConnection()) {
            List<Map<String, Object>> rows = new ArrayList<>();
            try (PreparedStatement ps = conn.prepareStatement("SELECT * FROM movies WHERE id = ? LIMIT 1")) {
                ps.setInt(1, id);
                try (ResultSet rs = ps.executeQuery()) {
                    if (!rs.next()) return null;
                    rows.add(readMovieRow(rs));
                }
            }

            List<Map<String, Object>> allGenres = listGenres(conn);
            hydrateMovies(conn, rows, allGenres, userId);
            Map<String, Object> movie = rows.get(0);

            Double commAvg = null;
            int commCount = 0;
            try (PreparedStatement ps = conn.prepareStatement("SELECT AVG(rating), COUNT(*) FROM ratings WHERE movie_id = ?")) {
                ps.setInt(1, id);
                try (ResultSet rs = ps.executeQuery()) {
                    if (rs.next()) {
                        double a = rs.getDouble(1);
                        if (!rs.wasNull()) commAvg = Math.round(a * 10.0) / 10.0;
                        commCount = rs.getInt(2);
                    }
                }
            }
            movie.put("community_avg", commAvg);
            movie.put("community_count", commCount);

            List<Map<String, Object>> related = new ArrayList<>();
            String relSql = """
                SELECT DISTINCT m.* FROM movies m
                JOIN movie_genres mg ON mg.movie_id = m.id
                WHERE mg.genre_id IN (SELECT genre_id FROM movie_genres WHERE movie_id = ?)
                  AND m.id <> ?
                ORDER BY m.popularity DESC, m.vote_avg DESC
                LIMIT 6
                """;
            try (PreparedStatement ps = conn.prepareStatement(relSql)) {
                ps.setInt(1, id);
                ps.setInt(2, id);
                try (ResultSet rs = ps.executeQuery()) {
                    while (rs.next()) related.add(readMovieRow(rs));
                }
            }
            hydrateMovies(conn, related, allGenres, userId);
            movie.put("related", related);
            return movie;
        }
    }

    public int upsertRating(int userId, int movieId, int rating) throws SQLException {
        try (Connection conn = getConnection()) {
            try (PreparedStatement check = conn.prepareStatement("SELECT id FROM movies WHERE id = ?")) {
                check.setInt(1, movieId);
                try (ResultSet rs = check.executeQuery()) {
                    if (!rs.next()) return -1;
                }
            }
            String sql = """
                INSERT INTO ratings (user_id, movie_id, rating, created_at, updated_at)
                VALUES (?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                ON DUPLICATE KEY UPDATE rating = VALUES(rating), updated_at = CURRENT_TIMESTAMP
                """;
            try (PreparedStatement ps = conn.prepareStatement(sql)) {
                ps.setInt(1, userId);
                ps.setInt(2, movieId);
                ps.setInt(3, rating);
                ps.executeUpdate();
            }
            return countUserRatings(conn, userId);
        }
    }

    public int deleteRating(int userId, int movieId) throws SQLException {
        try (Connection conn = getConnection()) {
            try (PreparedStatement ps = conn.prepareStatement("DELETE FROM ratings WHERE user_id = ? AND movie_id = ?")) {
                ps.setInt(1, userId);
                ps.setInt(2, movieId);
                ps.executeUpdate();
            }
            return countUserRatings(conn, userId);
        }
    }

    public List<Map<String, Object>> getUserRatings(int userId) throws SQLException {
        try (Connection conn = getConnection()) {
            String sql = """
                SELECT m.*, r.rating AS _u_rating, r.updated_at AS _rated_at
                FROM ratings r
                JOIN movies m ON m.id = r.movie_id
                WHERE r.user_id = ?
                ORDER BY r.updated_at DESC, m.title ASC
                """;
            List<Map<String, Object>> moviesList = new ArrayList<>();
            List<Integer> starValues = new ArrayList<>();
            List<String> dates = new ArrayList<>();
            try (PreparedStatement ps = conn.prepareStatement(sql)) {
                ps.setInt(1, userId);
                try (ResultSet rs = ps.executeQuery()) {
                    while (rs.next()) {
                        moviesList.add(readMovieRow(rs));
                        starValues.add(rs.getInt("_u_rating"));
                        Timestamp ts = rs.getTimestamp("_rated_at");
                        dates.add(ts != null ? ts.toInstant().toString() : Instant.now().toString());
                    }
                }
            }
            hydrateMovies(conn, moviesList, listGenres(conn), userId);
            List<Map<String, Object>> out = new ArrayList<>();
            for (int i = 0; i < moviesList.size(); i++) {
                Map<String, Object> row = new LinkedHashMap<>();
                row.put("movie_id", moviesList.get(i).get("id"));
                row.put("rating", starValues.get(i));
                row.put("rated_at", dates.get(i));
                row.put("movie", moviesList.get(i));
                out.add(row);
            }
            return out;
        }
    }

    public Map<String, Object> getRecommendationsData(Integer userId) throws SQLException {
        try (Connection conn = getConnection()) {
            List<Map<String, Object>> allGenres = listGenres(conn);
            double globalMean = 7.8;
            try (Statement st = conn.createStatement();
                 ResultSet rs = st.executeQuery("SELECT AVG(vote_avg) FROM movies")) {
                if (rs.next()) {
                    double v = rs.getDouble(1);
                    if (!rs.wasNull()) globalMean = v;
                }
            }

            List<Map<String, Object>> ratedMovies = new ArrayList<>();
            if (userId != null) {
                String rSql = "SELECT movie_id, rating FROM ratings WHERE user_id = ?";
                try (PreparedStatement ps = conn.prepareStatement(rSql)) {
                    ps.setInt(1, userId);
                    try (ResultSet rs = ps.executeQuery()) {
                        while (rs.next()) {
                            Map<String, Object> rm = new LinkedHashMap<>();
                            int mid = rs.getInt("movie_id");
                            rm.put("movie_id", mid);
                            rm.put("rating", rs.getInt("rating"));
                            rm.put("genreIds", getMovieGenreIds(conn, mid));
                            ratedMovies.add(rm);
                        }
                    }
                }
            }

            List<Map<String, Object>> candidates = new ArrayList<>();
            try (Statement st = conn.createStatement();
                 ResultSet rs = st.executeQuery("SELECT * FROM movies ORDER BY popularity DESC LIMIT 500")) {
                while (rs.next()) candidates.add(readMovieRow(rs));
            }
            hydrateMovies(conn, candidates, allGenres, userId);

            // Also run server-side Java BST ranking and include in payload
            List<Map<String, Object>> serverRanked = RecommendationBst.rankCandidates(
                    candidates, ratedMovies, allGenres, globalMean, 24);

            Map<String, Object> out = new LinkedHashMap<>();
            out.put("candidates", candidates);
            out.put("ratedMovies", ratedMovies);
            out.put("globalMean", globalMean);
            out.put("genres", allGenres);
            out.put("authenticated", userId != null);
            out.put("serverRanked", serverRanked);
            return out;
        }
    }

    // -------------------------------------------------------------------------
    // Chat History & Export
    // -------------------------------------------------------------------------
    public List<Map<String, Object>> getChatHistory(int userId) throws SQLException {
        String sql = "SELECT id, role, content, sources_json, created_at FROM chat_messages WHERE user_id = ? ORDER BY id ASC LIMIT 50";
        List<Map<String, Object>> out = new ArrayList<>();
        try (Connection conn = getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, userId);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    Map<String, Object> msg = new LinkedHashMap<>();
                    msg.put("id", String.valueOf(rs.getInt("id")));
                    msg.put("role", "model".equals(rs.getString("role")) ? "model" : "user");
                    msg.put("content", rs.getString("content"));
                    String srcRaw = rs.getString("sources_json");
                    Object parsedSrc = Collections.emptyList();
                    if (srcRaw != null && !srcRaw.isBlank()) {
                        try { parsedSrc = JsonUtil.parse(srcRaw); } catch (Exception ignored) {}
                    }
                    msg.put("sources", parsedSrc);
                    Timestamp ts = rs.getTimestamp("created_at");
                    msg.put("createdAt", ts != null ? ts.toInstant().toString() : Instant.now().toString());
                    out.add(msg);
                }
            }
        }
        return out;
    }

    public void saveChatExchange(int userId, String userMsg, String reply, List<Map<String, String>> sources) throws SQLException {
        String sql = "INSERT INTO chat_messages (user_id, role, content, sources_json) VALUES (?, ?, ?, ?)";
        try (Connection conn = getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, userId);
            ps.setString(2, "user");
            ps.setString(3, userMsg);
            ps.setString(4, "[]");
            ps.executeUpdate();

            ps.setInt(1, userId);
            ps.setString(2, "model");
            ps.setString(3, reply);
            ps.setString(4, JsonUtil.stringify(sources));
            ps.executeUpdate();
        }
    }

    public void clearChatHistory(int userId) throws SQLException {
        try (Connection conn = getConnection();
             PreparedStatement ps = conn.prepareStatement("DELETE FROM chat_messages WHERE user_id = ?")) {
            ps.setInt(1, userId);
            ps.executeUpdate();
        }
    }

    public Map<String, Object> getExportData(Map<String, Object> user) throws SQLException {
        int userId = JsonUtil.asInt(user.get("id"), 0);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("service", "watchlistd");
        out.put("exported_at", Instant.now().toString());
        out.put("account", user);
        out.put("ratings", getUserRatings(userId));
        out.put("concierge_history", getChatHistory(userId));
        return out;
    }

    // -------------------------------------------------------------------------
    // Admin Console Repository Methods
    // -------------------------------------------------------------------------
    public Map<String, Object> getAdminOverview() throws SQLException {
        try (Connection conn = getConnection()) {
            Map<String, Object> metrics = new LinkedHashMap<>();
            metrics.put("moviesCount", countTable(conn, "movies"));
            metrics.put("genresCount", countTable(conn, "genres"));
            metrics.put("usersCount", countTable(conn, "users"));
            metrics.put("ratingsCount", countTable(conn, "ratings"));
            metrics.put("chatMessagesCount", countTable(conn, "chat_messages"));

            try (Statement st = conn.createStatement();
                 ResultSet rs = st.executeQuery("SELECT COUNT(DISTINCT director) FROM movies")) {
                metrics.put("directorsCount", rs.next() ? rs.getInt(1) : 0);
            }
            try (Statement st = conn.createStatement();
                 ResultSet rs = st.executeQuery("SELECT ROUND(AVG(rating), 2) FROM ratings")) {
                Double avg = null;
                if (rs.next()) {
                    double v = rs.getDouble(1);
                    if (!rs.wasNull()) avg = v;
                }
                metrics.put("averageRating", avg);
            }

            List<Map<String, Object>> genreBreakdown = new ArrayList<>();
            String gSql = """
                SELECT g.id, g.name, COUNT(mg.movie_id) AS cnt
                FROM genres g
                LEFT JOIN movie_genres mg ON mg.genre_id = g.id
                GROUP BY g.id, g.name
                ORDER BY cnt DESC, g.name ASC
                """;
            try (Statement st = conn.createStatement(); ResultSet rs = st.executeQuery(gSql)) {
                while (rs.next()) {
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("id", rs.getInt("id"));
                    row.put("name", rs.getString("name"));
                    row.put("count", rs.getInt("cnt"));
                    genreBreakdown.add(row);
                }
            }

            Map<String, Object> out = new LinkedHashMap<>();
            out.put("metrics", metrics);
            out.put("genreBreakdown", genreBreakdown);
            out.put("recentRatings", listAdminRatings(conn, 20));
            out.put("genres", listGenres(conn));
            return out;
        }
    }

    public List<Map<String, Object>> listAdminUsers() throws SQLException {
        String sql = """
            SELECT u.id, u.email, u.display_name, u.role, u.auth_provider, u.created_at,
                   (SELECT COUNT(*) FROM ratings r WHERE r.user_id = u.id) AS ratings_count
            FROM users u ORDER BY u.created_at DESC
            """;
        List<Map<String, Object>> out = new ArrayList<>();
        try (Connection conn = getConnection();
             Statement st = conn.createStatement();
             ResultSet rs = st.executeQuery(sql)) {
            while (rs.next()) {
                Map<String, Object> u = new LinkedHashMap<>();
                u.put("id", rs.getInt("id"));
                u.put("email", rs.getString("email"));
                u.put("display_name", rs.getString("display_name"));
                u.put("role", rs.getString("role"));
                u.put("auth_provider", rs.getString("auth_provider"));
                u.put("ratings_count", rs.getInt("ratings_count"));
                Timestamp ts = rs.getTimestamp("created_at");
                u.put("created_at", ts != null ? ts.toInstant().toString() : Instant.now().toString());
                out.add(u);
            }
        }
        return out;
    }

    public boolean deleteMemberByAdmin(int targetId, int actorId) throws SQLException {
        if (targetId == actorId) return false;
        try (Connection conn = getConnection();
             PreparedStatement ps = conn.prepareStatement("DELETE FROM users WHERE id = ? AND role <> 'admin'")) {
            ps.setInt(1, targetId);
            return ps.executeUpdate() > 0;
        }
    }

    public List<Map<String, Object>> listAdminRatings() throws SQLException {
        try (Connection conn = getConnection()) {
            return listAdminRatings(conn, 100);
        }
    }

    private List<Map<String, Object>> listAdminRatings(Connection conn, int limit) throws SQLException {
        String sql = """
            SELECT r.user_id, u.email, u.display_name, r.movie_id, m.title, m.release_year, r.rating, r.updated_at
            FROM ratings r
            JOIN users u ON u.id = r.user_id
            JOIN movies m ON m.id = r.movie_id
            ORDER BY r.updated_at DESC
            LIMIT ?
            """;
        List<Map<String, Object>> out = new ArrayList<>();
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, limit);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("user_id", rs.getInt("user_id"));
                    row.put("user_email", rs.getString("email"));
                    row.put("user_display_name", rs.getString("display_name"));
                    row.put("movie_id", rs.getInt("movie_id"));
                    row.put("movie_title", rs.getString("title"));
                    row.put("movie_year", rs.getInt("release_year"));
                    row.put("rating", rs.getInt("rating"));
                    Timestamp ts = rs.getTimestamp("updated_at");
                    row.put("rated_at", ts != null ? ts.toInstant().toString() : Instant.now().toString());
                    out.add(row);
                }
            }
        }
        return out;
    }

    public void deleteRatingByAdmin(int userId, int movieId) throws SQLException {
        try (Connection conn = getConnection();
             PreparedStatement ps = conn.prepareStatement("DELETE FROM ratings WHERE user_id = ? AND movie_id = ?")) {
            ps.setInt(1, userId);
            ps.setInt(2, movieId);
            ps.executeUpdate();
        }
    }

    public Map<String, Object> createMovie(Map<String, Object> data) throws SQLException {
        try (Connection conn = getConnection()) {
            conn.setAutoCommit(false);
            try {
                int nextId = 1;
                try (Statement st = conn.createStatement();
                     ResultSet rs = st.executeQuery("SELECT COALESCE(MAX(id), 0) + 1 FROM movies")) {
                    if (rs.next()) nextId = rs.getInt(1);
                }
                int tmdbId = 900000 + nextId;
                String sql = """
                    INSERT INTO movies (id, tmdb_id, title, overview, release_year, director, runtime_min,
                                        country, poster_path, vote_avg, vote_count, popularity, motif, palette_json, visual_note)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """;
                try (PreparedStatement ps = conn.prepareStatement(sql)) {
                    ps.setInt(1, nextId);
                    ps.setInt(2, tmdbId);
                    ps.setString(3, JsonUtil.asString(data.get("title"), ""));
                    ps.setString(4, JsonUtil.asString(data.get("overview"), ""));
                    ps.setInt(5, JsonUtil.asInt(data.get("release_year"), 2024));
                    ps.setString(6, JsonUtil.asString(data.get("director"), ""));
                    ps.setInt(7, JsonUtil.asInt(data.get("runtime_min"), 110));
                    ps.setString(8, JsonUtil.asString(data.get("country"), "International"));
                    String poster = JsonUtil.asString(data.get("poster_path"), null);
                    if (poster == null || poster.isBlank()) ps.setNull(9, java.sql.Types.VARCHAR);
                    else ps.setString(9, poster);
                    ps.setDouble(10, JsonUtil.asDouble(data.get("vote_avg"), 8.0));
                    ps.setInt(11, JsonUtil.asInt(data.get("vote_count"), 1000));
                    ps.setDouble(12, JsonUtil.asDouble(data.get("popularity"), 40.0));
                    ps.setString(13, JsonUtil.asString(data.get("motif"), "monolith"));
                    ps.setString(14, JsonUtil.stringify(data.getOrDefault("palette", List.of("#0F172A", "#1E3A5F", "#D9B474"))));
                    ps.setString(15, JsonUtil.asString(data.get("visual_note"), ""));
                    ps.executeUpdate();
                }
                replaceMovieGenres(conn, nextId, data.get("genreIds"));
                conn.commit();
                return getMovieDetail(nextId, null);
            } catch (SQLException ex) {
                conn.rollback();
                throw ex;
            } finally {
                conn.setAutoCommit(true);
            }
        }
    }

    public Map<String, Object> updateMovie(int id, Map<String, Object> data) throws SQLException {
        try (Connection conn = getConnection()) {
            conn.setAutoCommit(false);
            try {
                String sql = """
                    UPDATE movies SET title=?, overview=?, release_year=?, director=?, runtime_min=?,
                                      country=?, vote_avg=?, motif=?, visual_note=?, updated_at=CURRENT_TIMESTAMP
                    WHERE id=?
                    """;
                int updated;
                try (PreparedStatement ps = conn.prepareStatement(sql)) {
                    ps.setString(1, JsonUtil.asString(data.get("title"), ""));
                    ps.setString(2, JsonUtil.asString(data.get("overview"), ""));
                    ps.setInt(3, JsonUtil.asInt(data.get("release_year"), 2024));
                    ps.setString(4, JsonUtil.asString(data.get("director"), ""));
                    ps.setInt(5, JsonUtil.asInt(data.get("runtime_min"), 110));
                    ps.setString(6, JsonUtil.asString(data.get("country"), "International"));
                    ps.setDouble(7, JsonUtil.asDouble(data.get("vote_avg"), 8.0));
                    ps.setString(8, JsonUtil.asString(data.get("motif"), "monolith"));
                    ps.setString(9, JsonUtil.asString(data.get("visual_note"), ""));
                    ps.setInt(10, id);
                    updated = ps.executeUpdate();
                }
                if (updated == 0) {
                    conn.rollback();
                    return null;
                }
                replaceMovieGenres(conn, id, data.get("genreIds"));
                conn.commit();
                return getMovieDetail(id, null);
            } catch (SQLException ex) {
                conn.rollback();
                throw ex;
            } finally {
                conn.setAutoCommit(true);
            }
        }
    }

    public boolean deleteMovie(int id) throws SQLException {
        try (Connection conn = getConnection();
             PreparedStatement ps = conn.prepareStatement("DELETE FROM movies WHERE id = ?")) {
            ps.setInt(1, id);
            return ps.executeUpdate() > 0;
        }
    }

    // -------------------------------------------------------------------------
    // Internal Helpers
    // -------------------------------------------------------------------------
    private void replaceMovieGenres(Connection conn, int movieId, Object genreIdsObj) throws SQLException {
        try (PreparedStatement del = conn.prepareStatement("DELETE FROM movie_genres WHERE movie_id = ?")) {
            del.setInt(1, movieId);
            del.executeUpdate();
        }
        if (genreIdsObj instanceof List<?> list) {
            try (PreparedStatement ins = conn.prepareStatement("INSERT IGNORE INTO movie_genres (movie_id, genre_id) VALUES (?, ?)")) {
                for (Object item : list) {
                    int gid = JsonUtil.asInt(item, 0);
                    if (gid > 0) {
                        ins.setInt(1, movieId);
                        ins.setInt(2, gid);
                        ins.addBatch();
                    }
                }
                ins.executeBatch();
            }
        }
    }

    private List<Map<String, Object>> listGenres(Connection conn) throws SQLException {
        List<Map<String, Object>> out = new ArrayList<>();
        try (Statement st = conn.createStatement();
             ResultSet rs = st.executeQuery("SELECT id, tmdb_id, name FROM genres ORDER BY name ASC")) {
            while (rs.next()) {
                Map<String, Object> g = new LinkedHashMap<>();
                g.put("id", rs.getInt("id"));
                g.put("tmdb_id", rs.getInt("tmdb_id"));
                g.put("name", rs.getString("name"));
                out.add(g);
            }
        }
        return out;
    }

    private List<Integer> getMovieGenreIds(Connection conn, int movieId) throws SQLException {
        List<Integer> ids = new ArrayList<>();
        try (PreparedStatement ps = conn.prepareStatement("SELECT genre_id FROM movie_genres WHERE movie_id = ?")) {
            ps.setInt(1, movieId);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) ids.add(rs.getInt(1));
            }
        }
        return ids;
    }

    private void hydrateMovies(
            Connection conn, List<Map<String, Object>> moviesList,
            List<Map<String, Object>> allGenres, Integer userId
    ) throws SQLException {
        if (moviesList.isEmpty()) return;
        Map<Integer, Map<String, Object>> genreById = new HashMap<>();
        for (Map<String, Object> g : allGenres) genreById.put(JsonUtil.asInt(g.get("id"), 0), g);

        StringBuilder placeholders = new StringBuilder();
        List<Integer> ids = new ArrayList<>();
        for (int i = 0; i < moviesList.size(); i++) {
            if (i > 0) placeholders.append(',');
            placeholders.append('?');
            ids.add(JsonUtil.asInt(moviesList.get(i).get("id"), 0));
        }

        Map<Integer, List<Map<String, Object>>> genresByMovie = new HashMap<>();
        try (PreparedStatement ps = conn.prepareStatement(
                "SELECT movie_id, genre_id FROM movie_genres WHERE movie_id IN (" + placeholders + ")")) {
            for (int i = 0; i < ids.size(); i++) ps.setInt(i + 1, ids.get(i));
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    int mid = rs.getInt("movie_id");
                    int gid = rs.getInt("genre_id");
                    Map<String, Object> g = genreById.get(gid);
                    if (g != null) {
                        genresByMovie.computeIfAbsent(mid, k -> new ArrayList<>()).add(g);
                    }
                }
            }
        }

        Map<Integer, Integer> userRatings = new HashMap<>();
        if (userId != null) {
            try (PreparedStatement ps = conn.prepareStatement(
                    "SELECT movie_id, rating FROM ratings WHERE user_id = ? AND movie_id IN (" + placeholders + ")")) {
                ps.setInt(1, userId);
                for (int i = 0; i < ids.size(); i++) ps.setInt(i + 2, ids.get(i));
                try (ResultSet rs = ps.executeQuery()) {
                    while (rs.next()) userRatings.put(rs.getInt("movie_id"), rs.getInt("rating"));
                }
            }
        }

        for (Map<String, Object> m : moviesList) {
            int mid = JsonUtil.asInt(m.get("id"), 0);
            List<Map<String, Object>> gList = genresByMovie.getOrDefault(mid, Collections.emptyList());
            List<Integer> gIds = new ArrayList<>();
            for (Map<String, Object> g : gList) gIds.add(JsonUtil.asInt(g.get("id"), 0));
            m.put("genres", gList);
            m.put("genreIds", gIds);
            m.put("user_rating", userRatings.getOrDefault(mid, null));
        }
    }

    private Map<String, Object> readMovieRow(ResultSet rs) throws SQLException {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", rs.getInt("id"));
        m.put("tmdb_id", rs.getInt("tmdb_id"));
        m.put("title", rs.getString("title"));
        m.put("release_year", rs.getInt("release_year"));
        m.put("overview", rs.getString("overview"));
        m.put("poster_path", rs.getString("poster_path"));
        m.put("director", rs.getString("director"));
        m.put("runtime_min", rs.getInt("runtime_min"));
        m.put("country", rs.getString("country"));
        m.put("motif", rs.getString("motif"));
        Object palette = List.of("#0F172A", "#1E3A5F", "#D9B474");
        String palJson = rs.getString("palette_json");
        if (palJson != null && !palJson.isBlank()) {
            try { palette = JsonUtil.parse(palJson); } catch (Exception ignored) {}
        }
        m.put("palette", palette);
        m.put("visual_note", rs.getString("visual_note"));
        m.put("popularity", rs.getDouble("popularity"));
        m.put("vote_avg", rs.getDouble("vote_avg"));
        m.put("vote_count", rs.getInt("vote_count"));
        return m;
    }

    private Map<String, Object> formatUser(ResultSet rs) throws SQLException {
        Map<String, Object> u = new LinkedHashMap<>();
        u.put("id", rs.getInt("id"));
        u.put("email", rs.getString("email"));
        u.put("display_name", rs.getString("display_name"));
        u.put("role", "admin".equals(rs.getString("role")) ? "admin" : "member");
        u.put("email_verified_at", rs.getInt("email_verified") == 1 ? Instant.now().toString() : null);
        Timestamp created = rs.getTimestamp("created_at");
        u.put("created_at", created != null ? created.toInstant().toString() : Instant.now().toString());
        u.put("ratings_count", rs.getInt("ratings_count"));
        u.put("auth_provider", rs.getString("auth_provider"));
        return u;
    }

    private int countUserRatings(Connection conn, int userId) throws SQLException {
        try (PreparedStatement ps = conn.prepareStatement("SELECT COUNT(*) FROM ratings WHERE user_id = ?")) {
            ps.setInt(1, userId);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? rs.getInt(1) : 0;
            }
        }
    }

    private static void bindParams(PreparedStatement ps, List<Object> params) throws SQLException {
        for (int i = 0; i < params.size(); i++) {
            Object p = params.get(i);
            if (p instanceof Integer iv) ps.setInt(i + 1, iv);
            else if (p instanceof Long lv) ps.setLong(i + 1, lv);
            else if (p instanceof Double dv) ps.setDouble(i + 1, dv);
            else ps.setString(i + 1, String.valueOf(p));
        }
    }

    private static String truncate(String s, int max) {
        if (s == null) return "";
        return s.length() > max ? s.substring(0, max) : s;
    }
}
