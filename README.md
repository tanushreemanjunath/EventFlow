
# EventFlow – College Event Management System

A small full-stack college project with two separate password-protected areas:
- **Student portal:** create an account, log in, browse/search/filter events, register, join a waitlist, cancel and see personal registrations.
- **Admin portal:** admin login, create/edit/delete events, view participant lists and mark attendance.

## Requirements
- Node.js 18 or newer
- Optional: Docker Desktop
- Optional: Jenkins for the CI/CD demonstration

## Run locally (Windows PowerShell)
1. Extract this ZIP.
2. Open the extracted `EventFlow_Password_Portals` folder in VS Code.
3. Open Terminal → New Terminal.
4. Run:
   ```powershell
   npm start
   ```
5. Open `http://localhost:3000` in your browser.

No `npm install` is required because this demo uses Node.js built-in modules only.

## Login details
**Admin portal:** open `http://localhost:3000/admin.html`
- Username: `admin`
- Password: `ChangeThisAdminPassword123!`

**Student portal:** open `http://localhost:3000/`
- Click **Create account**, enter a name, email and password (minimum 8 characters).
- Log in with that email and password next time.

Student accounts are held in memory for this simple classroom demo. Event data is saved in `data/events.json`.

## Docker
Build:
```powershell
docker build -t eventflow .
```
Run:
```powershell
docker run -d --name eventflow-demo -p 3000:3000 -v eventflow-data:/app/data -e ADMIN_PASSWORD=YourNewAdminPassword123! eventflow
```
Then visit `http://localhost:3000`.

## Jenkins
The included Jenkinsfile is written for a Windows Jenkins agent and runs npm tests, builds a Docker image and starts a container. It uses `bat`, so use a Windows agent with Node.js, npm and Docker available on PATH. For a quick local smoke test, run `npm start`.

## Important demo/security notes
- Change the default admin password before presenting or deploying.
- This is a college demonstration starter, not production-ready authentication. Sessions are in memory and reset when the server restarts; use HTTPS and a persistent user database, CSRF protection, rate limiting and stronger session management before public deployment.
- Student account registrations are also in memory and reset on server restart. Event data persists in `data/events.json` (or the Docker volume).
