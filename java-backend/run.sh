#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

if ! command -v javac >/dev/null 2>&1; then
  echo "[ERROR] JDK 17+ (javac) not found in PATH. Install OpenJDK 17 or newer."
  exit 1
fi

DRIVER_JAR="$(ls lib/mysql-connector-*.jar 2>/dev/null | head -n 1 || true)"
if [[ -z "${DRIVER_JAR}" ]]; then
  echo "[ERROR] MySQL JDBC driver JAR not found in java-backend/lib/"
  echo "Download mysql-connector-j-*.jar from https://dev.mysql.com/downloads/connector/j/"
  echo "Place it in java-backend/lib/ and re-run ./run.sh"
  exit 1
fi

mkdir -p out
echo "Compiling pure Java sources..."
javac -d out src/watchlistd/*.java

echo "Starting watchlistd pure Java server..."
exec java -cp "out:${DRIVER_JAR}" watchlistd.WatchlistdServer
