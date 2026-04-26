# SecureVault

SecureVault is a production-focused secure notes REST API built with Node.js 20, TypeScript, Express, Prisma, and PostgreSQL.

## Features

- JWT authentication with RS256 (access: 15m, refresh: 7d)
- Refresh token rotation and revocation
- Password hashing with bcrypt (12 rounds)
- AES-256-GCM encryption at rest for note title and content
- Zod request validation middleware across all routes
- Per-route and per-user rate limiting
- Threat logging to database for suspicious activity
- Strict TypeScript configuration

## Tech Stack

- Node.js 20
- TypeScript (strict mode)
- Express.js
- Prisma ORM
- PostgreSQL
- JWT (RS256)
- bcrypt
- zod
- helmet
- express-rate-limit
- cors

## Project Structure

```text
src/
  app.ts
  server.ts
  config/
    env.ts
  middleware/
    auth.ts
    rateLimiter.ts
    threatLogger.ts
    validate.ts
  modules/
    auth/
      auth.router.ts
      auth.controller.ts
      auth.service.ts
      auth.schema.ts
    notes/
      notes.router.ts
      notes.controller.ts
      notes.service.ts
      notes.schema.ts
    dashboard/
      dashboard.router.ts
      dashboard.controller.ts
  prisma/
    schema.prisma
    client.ts
  utils/
    crypto.ts
    jwt.ts
    httpError.ts
```

## Setup

1. Install dependencies:

```bash
npm install
```

2. Copy and edit environment variables:

```bash
cp .env.example .env
```

3. Generate Prisma client:

```bash
npm run prisma:generate
```

4. Run database migrations:

```bash
npm run prisma:migrate
```

5. Start development server:

```bash
npm run dev
```

6. Build production artifacts:

```bash
npm run build
```

7. Start production server:

```bash
npm run start
```

## Environment Variables

- DATABASE_URL: PostgreSQL connection string
- JWT_PRIVATE_KEY: base64-encoded RS256 private key PEM
- JWT_PUBLIC_KEY: base64-encoded RS256 public key PEM
- NOTES_ENCRYPTION_KEY: 32-byte hex string (64 hex chars)
- ALLOWED_ORIGINS: comma-separated CORS allowlist
- PORT: API port

### Generate RSA key pair and base64 encode

```bash
# Private key
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out jwt-private.pem

# Public key
openssl rsa -pubout -in jwt-private.pem -out jwt-public.pem

# Base64 encode for .env
base64 -w 0 jwt-private.pem
base64 -w 0 jwt-public.pem
```

On Windows PowerShell:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("jwt-private.pem"))
[Convert]::ToBase64String([IO.File]::ReadAllBytes("jwt-public.pem"))
```

## API Routes

Base URL:

```text
http://localhost:4000
```

### Health

```bash
curl -X GET http://localhost:4000/health
```

### Auth

1. Register

```bash
curl -X POST http://localhost:4000/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"StrongPass123!"}'
```

2. Login

```bash
curl -X POST http://localhost:4000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"StrongPass123!"}'
```

3. Refresh

```bash
curl -X POST http://localhost:4000/auth/refresh \
  -H "Content-Type: application/json" \
  -d '{"refreshToken":"<refresh-token>"}'
```

4. Logout

```bash
curl -X POST http://localhost:4000/auth/logout \
  -H "Content-Type: application/json" \
  -d '{"refreshToken":"<refresh-token>"}'
```

### Notes (Authorization required)

Use:

```text
-H "Authorization: Bearer <access-token>"
```

1. List notes

```bash
curl -X GET http://localhost:4000/notes \
  -H "Authorization: Bearer <access-token>"
```

2. Create note

```bash
curl -X POST http://localhost:4000/notes \
  -H "Authorization: Bearer <access-token>" \
  -H "Content-Type: application/json" \
  -d '{"title":"Secrets","content":"My encrypted note"}'
```

3. Get note by ID

```bash
curl -X GET http://localhost:4000/notes/<note-id> \
  -H "Authorization: Bearer <access-token>"
```

4. Update note

```bash
curl -X PATCH http://localhost:4000/notes/<note-id> \
  -H "Authorization: Bearer <access-token>" \
  -H "Content-Type: application/json" \
  -d '{"title":"Updated title","content":"Updated content"}'
```

5. Delete note

```bash
curl -X DELETE http://localhost:4000/notes/<note-id> \
  -H "Authorization: Bearer <access-token>"
```

### Dashboard (Authorization required)

1. Threat logs (last 100)

```bash
curl -X GET http://localhost:4000/dashboard/threats \
  -H "Authorization: Bearer <access-token>"
```

2. Security stats

```bash
curl -X GET http://localhost:4000/dashboard/stats \
  -H "Authorization: Bearer <access-token>"
```

## Security Decisions

1. Password storage
- Passwords are hashed with bcrypt at 12 rounds.
- Password hashes are never returned in API responses.

2. JWT hardening
- RS256 is used with asymmetric keys from environment variables.
- Tokens are verified for algorithm, issuer, and audience.
- Expired/invalid tokens return 401, not 500.

3. Refresh token rotation
- Each refresh request revokes the old token and issues a new one.
- Revoked or expired refresh tokens are rejected.

4. Encryption at rest
- Note title and content are encrypted using AES-256-GCM before DB writes.
- A unique IV is generated per encrypted field and stored with the note.
- Auth tags are stored and validated during decryption.

5. Input validation
- Every route applies zod validation through shared middleware.
- Invalid bodies return 400 with flattened validation errors.

6. Rate limiting
- /auth/login: 5 requests per 15 minutes per IP.
- /auth/register: 10 requests per hour per IP.
- /notes: 60 requests per minute per authenticated user.
- Rate limit hits return 429 with JSON { "error": "Too many requests" }.

7. CORS controls
- Only origins from ALLOWED_ORIGINS are accepted.
- Non-allowed origins are rejected with 403.

8. Secure headers
- Helmet is enabled with Content Security Policy enabled.

9. Threat logging
- Threat events are persisted in ThreatLog for:
  - login failures (3+ for same email)
  - JWT validation failures
  - rate limit hits
  - zod validation failures on auth routes

10. Ownership enforcement
- Note read/update/delete verifies that authenticated user owns the note.
- Non-owners receive 403.

11. Error handling
- API returns standardized status codes.
- Internal errors return generic 500 without stack traces.

## Status Codes Used

- 200: successful GET/update/delete/logout
- 201: successful create
- 400: validation errors / bad input
- 401: unauthorized / invalid token
- 403: forbidden (ownership or CORS)
- 404: not found
- 409: duplicate email conflict
- 429: rate limit reached
- 500: internal server error
