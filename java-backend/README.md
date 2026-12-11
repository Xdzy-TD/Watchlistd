# watchlistd — Pure Java (JDK 17+) + XAMPP MySQL Setup

This backend is written strictly in **pure Java** (`com.sun.net.httpserver.HttpServer`, `java.sql.*` JDBC, `java.net.http.HttpClient`, `PBKDF2WithHmacSHA256`) with **zero frameworks** (no Spring, no Maven, no Tomcat) and serves the strict **HTML5 + CSS3 + Vanilla JavaScript** frontend directly.

## Quick Start (XAMPP + JDK 17+)

1. **Start MySQL in XAMPP Control Panel**
   - Click **Start** next to **MySQL** (Apache is not needed — Java serves the website directly!).
   - Optional: You can import `database/watchlistd_mysql.sql` in **phpMyAdmin**, or simply let the Java server auto-create and seed the `watchlistd` database (14 genres & 216 films) automatically on first startup.

2. **Add the MySQL JDBC Driver**
   - Download `mysql-connector-j-*.jar` (Platform Independent) from [dev.mysql.com/downloads/connector/j/](https://dev.mysql.com/downloads/connector/j/).
   - Copy the `.jar` file into `java-backend/lib/`.

3. **Configure Local Settings**
   - Copy `config.properties.example` to `config.properties`.
   - Default XAMPP settings (`127.0.0.1:3306`, user `root`, empty password) work out of the box.
   - Add your `GEMINI_API_KEY` to enable the Search-grounded Cinema Concierge drawer.

4. **Compile & Launch**
   - **Windows**: Double-click `run.bat` (or run `run.bat` in Command Prompt).
   - **macOS / Linux**: Run `chmod +x run.sh && ./run.sh`.
   - Open `http://localhost:8080` in your browser!
   - Visit `http://localhost:8080/#/admin` to claim or sign in as `admin@adtu`.
