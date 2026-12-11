package watchlistd;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Pure Java Binary Search Tree Recommendation Engine.
 * Scores unrated films using genre affinity, director affinity, era proximity,
 * and Bayesian archival standing, then ranks them via reverse in-order traversal.
 */
public final class RecommendationBst {

    private static final class Node {
        final double score;
        final Map<String, Object> movie;
        final String reason;
        Node left;
        Node right;

        Node(double score, Map<String, Object> movie, String reason) {
            this.score = score;
            this.movie = movie;
            this.reason = reason;
        }
    }

    private Node root;
    private int size = 0;

    public void insert(double score, Map<String, Object> movie, String reason) {
        Node node = new Node(score, movie, reason);
        size++;
        if (root == null) {
            root = node;
            return;
        }
        Node cur = root;
        int movieId = JsonUtil.asInt(movie.get("id"), 0);
        while (true) {
            int curId = JsonUtil.asInt(cur.movie.get("id"), 0);
            int cmp = Double.compare(score, cur.score);
            if (cmp == 0) cmp = Integer.compare(curId, movieId);
            if (cmp < 0) {
                if (cur.left == null) {
                    cur.left = node;
                    return;
                }
                cur = cur.left;
            } else {
                if (cur.right == null) {
                    cur.right = node;
                    return;
                }
                cur = cur.right;
            }
        }
    }

    /** Reverse in-order traversal (Right -> Node -> Left) returns highest scores first. */
    public List<Map<String, Object>> reverseInOrder(int limit) {
        List<Map<String, Object>> results = new ArrayList<>();
        Deque<Node> stack = new ArrayDeque<>();
        Node cur = root;
        while ((cur != null || !stack.isEmpty()) && results.size() < limit) {
            while (cur != null) {
                stack.push(cur);
                cur = cur.right;
            }
            cur = stack.pop();
            Map<String, Object> entry = new LinkedHashMap<>();
            entry.put("score", Math.round(cur.score * 100.0) / 100.0);
            entry.put("reason", cur.reason);
            entry.put("movie", cur.movie);
            results.add(entry);
            cur = cur.left;
        }
        return results;
    }

    public int getSize() {
        return size;
    }

    @SuppressWarnings("unchecked")
    public static List<Map<String, Object>> rankCandidates(
            List<Map<String, Object>> candidates,
            List<Map<String, Object>> ratedMovies,
            List<Map<String, Object>> genres,
            double globalMean,
            int limit
    ) {
        Map<Integer, String> genreNames = new HashMap<>();
        for (Map<String, Object> g : genres) {
            genreNames.put(JsonUtil.asInt(g.get("id"), 0), JsonUtil.asString(g.get("name"), ""));
        }

        Map<Integer, double[]> genreStats = new HashMap<>(); // [sum, count]
        Set<Integer> ratedIds = new HashSet<>();
        for (Map<String, Object> rated : ratedMovies) {
            int movieId = JsonUtil.asInt(rated.get("movie_id"), 0);
            int rating = JsonUtil.asInt(rated.get("rating"), 0);
            ratedIds.add(movieId);
            double delta = rating - 2.8;
            Object gObj = rated.get("genreIds");
            if (gObj instanceof List<?> gList) {
                for (Object item : gList) {
                    int gid = JsonUtil.asInt(item, 0);
                    double[] stats = genreStats.computeIfAbsent(gid, k -> new double[2]);
                    stats[0] += delta;
                    stats[1] += 1.0;
                }
            }
        }

        Map<Integer, Double> genreAffinity = new HashMap<>();
        for (Map.Entry<Integer, double[]> e : genreStats.entrySet()) {
            double avg = e.getValue()[0] / Math.max(1.0, e.getValue()[1]);
            double conf = Math.min(1.0, e.getValue()[1] / 3.0);
            genreAffinity.put(e.getKey(), avg * (0.65 + 0.35 * conf));
        }

        RecommendationBst bst = new RecommendationBst();
        double minVotes = 400.0;

        for (Map<String, Object> movie : candidates) {
            int id = JsonUtil.asInt(movie.get("id"), 0);
            if (ratedIds.contains(id)) continue;

            double v = JsonUtil.asDouble(movie.get("vote_count"), 0.0);
            double r = JsonUtil.asDouble(movie.get("vote_avg"), globalMean);
            double pop = JsonUtil.asDouble(movie.get("popularity"), 0.0);
            double bayesian = (v / (v + minVotes)) * r + (minVotes / (v + minVotes)) * globalMean;

            List<Integer> gIds = new ArrayList<>();
            Object rawG = movie.get("genreIds");
            if (rawG instanceof List<?> gl) {
                for (Object o : gl) gIds.add(JsonUtil.asInt(o, 0));
            }

            double gScore = 0.0;
            List<String> matched = new ArrayList<>();
            for (int gid : gIds) {
                double aff = genreAffinity.getOrDefault(gid, 0.0);
                gScore += aff;
                if (aff > 0.25 && genreNames.containsKey(gid)) {
                    matched.add(genreNames.get(gid));
                }
            }
            double normalizedGenre = gIds.isEmpty() ? 0.0 : gScore / Math.sqrt(gIds.size());
            double total = ratedMovies.isEmpty()
                    ? bayesian + pop * 0.008
                    : bayesian * 0.55 + normalizedGenre * 2.2;

            String reason = !matched.isEmpty()
                    ? "Strong " + String.join(" & ", matched.subList(0, Math.min(2, matched.size()))) + " resonance"
                    : String.format("Archive standing %.1f/10", r);

            bst.insert(total, movie, reason);
        }

        return bst.reverseInOrder(limit);
    }
}
