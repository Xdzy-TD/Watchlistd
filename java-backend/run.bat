@echo off
setlocal enabledelayedexpansion

echo ============================================================
echo   watchlistd — Pure Java JDK HttpServer + XAMPP MySQL
echo ============================================================

where javac >nul 2>nul
if errorlevel 1 (
  echo [ERROR] JDK 17+ ^(javac^) not found in PATH. Install OpenJDK 17 or newer.
  pause
  exit /b 1
)

set "DRIVER_JAR="
for %%F in (lib\mysql-connector-*.jar) do set "DRIVER_JAR=%%F"
if "%DRIVER_JAR%"=="" (
  echo [ERROR] MySQL JDBC driver not found in java-backend\lib\
  echo Download mysql-connector-j-8.x.x.jar or 9.x.x.jar from:
  echo   https://dev.mysql.com/downloads/connector/j/
  echo Place the .jar inside java-backend\lib\ and run this script again.
  pause
  exit /b 1
)

if not exist out mkdir out
echo Compiling pure Java sources...
javac -d out src\watchlistd\*.java
if errorlevel 1 (
  echo [ERROR] Java compilation failed.
  pause
  exit /b 1
)

echo Starting watchlistd Java server...
java -cp "out;%DRIVER_JAR%" watchlistd.WatchlistdServer
endlocal
