# Kankai Secondary School Result Portal

Express + EJS website with a MongoDB backend. It includes static school pages, student results, an admin portal, uploads, and email notifications.

## NepalCloud cPanel deployment

The NepalCloud Unlimited plan lists Node.js applications and cPanel. This project needs a Node.js app and an external MongoDB service; the plan's MySQL databases are not a substitute for MongoDB. Confirm cPanel offers the app's required Node.js version before deployment. `package.json` currently requires Node.js 24.13.1 or later in major version 24.

### Before deploying

1. Create a MongoDB Atlas cluster and database named `kankai_result_db`. Create a database user and allow connections from the hosting server's outbound IP. If the host does not provide a fixed outbound IP, ask NepalCloud for its recommended Atlas network access setup.
2. Have your domain pointed to the hosting account and enable its free SSL certificate.
3. In cPanel, create a persistent directory outside `public_html`, for example `/home/CPANEL_USERNAME/kankai-storage`. Ensure the Node app user can write to it.
4. Copy this project to a directory outside `public_html`, such as `/home/CPANEL_USERNAME/kankai-result-portal`. Do not upload `node_modules`, `.env`, or local log files.

### Create the Node.js app in cPanel

1. Open **Setup Node.js App** (or the Node.js application tool provided in cPanel).
2. Create a production application using Node.js **24.x**, set the application root to `kankai-result-portal`, and set the startup file to `backend/app.js`. Attach the app to the domain or subdomain you want to serve.
3. Add the environment variables from `.env.example` in the cPanel application environment. Use real values, not the example placeholders. Set `STORAGE_DIR` to the full persistent directory path created above.
4. In the app directory, run the cPanel **Run NPM Install** action (or `npm install --omit=dev` in the app terminal). The start command is `npm start` and starts one process, which is appropriate for shared hosting.
5. Restart the application from cPanel. The app connects to MongoDB before it starts accepting requests. Check `https://YOUR_DOMAIN/health`; it should return HTTP 200 once the database is connected.

### Required environment variables

Set these in cPanel's app environment; do not commit real secrets:

- `NODE_ENV=production`
- `MONGODB_URI`: MongoDB Atlas connection string, with URL-encoded special characters in the database password.
- `MONGODB_URI_FALLBACK` is optional. When supplied, set `MONGODB_PREFER_FALLBACK=true` to prefer this direct connection in production; the app will use the same selected URI for database access and session storage.
- `MONGODB_DB_NAME=kankai_result_db`
- `SESSION_SECRET`: unique random secret (at least 32 random bytes).
- `CLEAR_DB_SECRET`: a different unique random secret; this guards the destructive clear-database action.
- `ADMIN_USERNAME` and `ADMIN_PASSWORD`: strong initial admin credentials.
- `STORAGE_DIR`: writable persistent directory outside the public web root. The app stores uploaded photos, gallery state, and mutable JSON data here.
- `ADMIN_SEED_ENABLED=true` for first startup. After confirming the admin account exists, change to `false` and restart so the bootstrap credentials cannot recreate or reset it.
- `WEB_CONCURRENCY=1`

SMTP variables (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `ADMISSION_EMAIL_TO`, `ADMIN_PASSWORD_RESET_EMAIL`, and `ADMISSION_EMAIL_FROM`) enable admission notifications and admin password reset email. Without them, the website and results can run, but those email functions will not send. For Gmail, use an app password, not the account password.

### Domain and launch checks

- Ensure HTTPS is active before using the admin portal. Production cookies are marked secure.
- Visit `/health`, `/`, `/result`, and `/admin/login` over HTTPS.
- Sign in with the initial admin account, then change `ADMIN_SEED_ENABLED=false` in cPanel and restart.
- Submit a test upload and verify it remains available after restarting the app; this confirms `STORAGE_DIR` is persistent and writable.
- Configure Atlas backups and keep an independent copy of MongoDB data and the storage directory. Do not rely only on a hosting provider's general backup statement.

## Local development

1. Copy `.env.example` to `.env` and set MongoDB credentials and local secrets.
2. Install dependencies with `npm install`.
3. Run `npm run dev` for development, or `npm run start:single` to start the app directly.

## Other hosting platforms

Use `npm start` as the production start command. The server listens on the `PORT` supplied by the host and binds to `0.0.0.0` by default. Configure all required environment variables, a persistent writable `STORAGE_DIR`, MongoDB network access, and HTTPS. On Railway, mount a volume at `/app/storage` and set `STORAGE_DIR=/app/storage`.

### Fixing `Set SESSION_SECRET to a strong random value`

This message means the hosting service did not provide `SESSION_SECRET` to the app. Generate a unique value on your computer with:

```sh
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Copy the output into the hosting service's environment variables as `SESSION_SECRET` (for Railway, use the service's **Variables** settings), then redeploy or restart the service. Do not commit the generated value or put it in a public repository. Do not use the placeholder from `.env.example`.

If startup then reports another missing variable, add the remaining required values listed above, especially `MONGODB_URI`, `CLEAR_DB_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, and `STORAGE_DIR`. The app reports missing required variables one at a time as it starts.

## Project data

- Public pages and images: `frontend/`
- Express routes, EJS views, and models: `backend/`
- Runtime uploads and mutable data: `STORAGE_DIR` (must persist across deployments)
- The `.env` file, secrets, `node_modules`, and runtime storage are excluded from git.
