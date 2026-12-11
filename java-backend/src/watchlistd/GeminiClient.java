package watchlistd;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Pure Java java.net.http.HttpClient integration for the Gemini REST API
 * using gemini-4-hydrogen (fallback: gemini-3.5-flash-lite) with Google Search grounding.
 */
public final class GeminiClient {
    private static final String[] MODELS = { "gemini-4-hydrogen", "gemini-3.5-flash-lite" };
    private static final String SYSTEM_INSTRUCTION =
            "You are the Watchlistd Cinema Archivist, an erudite, composed film historian and curator for the Watchlistd cinema archive. "
            + "Speak with measured clarity and genuine film scholarship—precise, engaging, and free of filler or slang. "
            + "When discussing filmography, releases, awards, box office, streaming availability, or recent cinema news, use Google Search grounding to verify facts. "
            + "Recommend specific films, double features, directors, and thematic links thoughtfully, keeping replies concise (2-4 crisp paragraphs).";

    private final String apiKey;
    private final HttpClient http;

    public GeminiClient(String apiKey) {
        this.apiKey = apiKey == null ? "" : apiKey.trim();
        this.http = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(15))
                .build();
    }

    public static final class ConciergeResult {
        public final String reply;
        public final List<Map<String, String>> sources;

        public ConciergeResult(String reply, List<Map<String, String>> sources) {
            this.reply = reply;
            this.sources = sources;
        }
    }

    public static final class ServiceException extends Exception {
        public final int statusCode;

        public ServiceException(int statusCode, String message) {
            super(message);
            this.statusCode = statusCode;
        }
    }

    public ConciergeResult ask(
            List<Map<String, Object>> history,
            String message,
            Map<String, Object> pageContext
    ) throws ServiceException {
        if (apiKey.isEmpty() || apiKey.startsWith("YOUR_")) {
            throw new ServiceException(
                    503,
                    "GEMINI_API_KEY is not configured on the Java server. Set it in config.properties or your environment."
            );
        }

        StringBuilder sysText = new StringBuilder(SYSTEM_INSTRUCTION);
        if (pageContext != null) {
            String title = JsonUtil.asString(pageContext.get("movieTitle"), "").trim();
            if (!title.isEmpty()) {
                String director = JsonUtil.asString(pageContext.get("director"), "").trim();
                int year = JsonUtil.asInt(pageContext.get("releaseYear"), 0);
                sysText.append("\n\n[Current film on screen: \"").append(title).append("\"");
                if (year > 0) sysText.append(" (").append(year).append(")");
                if (!director.isEmpty()) sysText.append(", directed by ").append(director);
                sysText.append(". Use this context only if the user refers to \"this film\" or \"this director\".]");
            }
        }

        List<Map<String, Object>> contents = new ArrayList<>();
        if (history != null) {
            int start = Math.max(0, history.size() - 12);
            for (int i = start; i < history.size(); i++) {
                Map<String, Object> turn = history.get(i);
                String role = JsonUtil.asString(turn.get("role"), "");
                String content = JsonUtil.asString(turn.get("content"), "").trim();
                if (("user".equals(role) || "model".equals(role)) && !content.isEmpty()) {
                    contents.add(buildTurn(role, content.length() > 2000 ? content.substring(0, 2000) : content));
                }
            }
        }
        contents.add(buildTurn("user", message.length() > 2000 ? message.substring(0, 2000) : message));

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("system_instruction", Map.of("parts", List.of(Map.of("text", sysText.toString()))));
        payload.put("contents", contents);
        payload.put("tools", List.of(Map.of("google_search", Map.of())));

        String jsonBody = JsonUtil.stringify(payload);
        ServiceException lastErr = null;

        for (int i = 0; i < MODELS.length; i++) {
            String model = MODELS[i];
            try {
                URI uri = URI.create(
                        "https://generativelanguage.googleapis.com/v1beta/models/"
                                + model + ":generateContent"
                );
                HttpRequest req = HttpRequest.newBuilder(uri)
                        .timeout(Duration.ofSeconds(35))
                        .header("Content-Type", "application/json")
                        .header("x-goog-api-key", apiKey)
                        .POST(HttpRequest.BodyPublishers.ofString(jsonBody))
                        .build();

                HttpResponse<String> resp = http.send(req, HttpResponse.BodyHandlers.ofString());
                int code = resp.statusCode();
                if (code == 429 || code == 404 || code == 503) {
                    lastErr = new ServiceException(
                            code == 429 ? 429 : 502,
                            code == 429
                                    ? "The Cinema Concierge has temporarily reached its Gemini Search quota. Please retry shortly."
                                    : "The Gemini service is temporarily unavailable."
                    );
                    if (i < MODELS.length - 1) continue;
                    throw lastErr;
                }
                if (code < 200 || code >= 300) {
                    throw new ServiceException(502, "Gemini API returned HTTP " + code + ".");
                }

                return parseGeminiResponse(resp.body());
            } catch (IOException | InterruptedException e) {
                if (e instanceof InterruptedException) Thread.currentThread().interrupt();
                lastErr = new ServiceException(502, "Unable to contact Gemini API: " + e.getMessage());
            }
        }

        throw lastErr != null ? lastErr : new ServiceException(502, "Unable to complete Cinema Concierge request.");
    }

    private static Map<String, Object> buildTurn(String role, String text) {
        Map<String, Object> turn = new LinkedHashMap<>();
        turn.put("role", role);
        turn.put("parts", List.of(Map.of("text", text)));
        return turn;
    }

    @SuppressWarnings("unchecked")
    private static ConciergeResult parseGeminiResponse(String rawJson) throws ServiceException {
        Map<String, Object> root = JsonUtil.parseObject(rawJson);
        Object candsObj = root.get("candidates");
        if (!(candsObj instanceof List<?> cands) || cands.isEmpty()) {
            throw new ServiceException(502, "The Cinema Concierge returned an empty response.");
        }
        Map<String, Object> first = (Map<String, Object>) cands.get(0);
        StringBuilder reply = new StringBuilder();
        Object contentObj = first.get("content");
        if (contentObj instanceof Map<?, ?> contentMap) {
            Object partsObj = contentMap.get("parts");
            if (partsObj instanceof List<?> parts) {
                for (Object p : parts) {
                    if (p instanceof Map<?, ?> pm) {
                        String t = JsonUtil.asString(pm.get("text"), "");
                        if (!t.isEmpty()) reply.append(t);
                    }
                }
            }
        }
        String finalReply = reply.toString().trim();
        if (finalReply.isEmpty()) {
            throw new ServiceException(502, "The Cinema Concierge returned an empty response.");
        }

        List<Map<String, String>> sources = new ArrayList<>();
        Set<String> seen = new LinkedHashSet<>();
        Object gmObj = first.get("groundingMetadata");
        if (gmObj instanceof Map<?, ?> gm) {
            Object chunksObj = gm.get("groundingChunks");
            if (chunksObj instanceof List<?> chunks) {
                for (Object ch : chunks) {
                    if (!(ch instanceof Map<?, ?> cm)) continue;
                    Object webObj = cm.get("web");
                    if (!(webObj instanceof Map<?, ?> web)) continue;
                    String uri = sanitizeHttpUrl(JsonUtil.asString(web.get("uri"), ""));
                    if (uri == null || !seen.add(uri)) continue;
                    String title = JsonUtil.asString(web.get("title"), "").trim();
                    if (title.isEmpty()) title = URI.create(uri).getHost();
                    if (title.length() > 140) title = title.substring(0, 140);
                    Map<String, String> src = new LinkedHashMap<>();
                    src.put("title", title);
                    src.put("uri", uri);
                    sources.add(src);
                    if (sources.size() >= 6) break;
                }
            }
        }

        return new ConciergeResult(finalReply, sources);
    }

    private static String sanitizeHttpUrl(String raw) {
        if (raw == null || raw.isBlank()) return null;
        try {
            URI u = URI.create(raw.trim());
            String scheme = u.getScheme();
            if ("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme)) {
                return u.toString();
            }
        } catch (IllegalArgumentException ignored) {}
        return null;
    }
}
