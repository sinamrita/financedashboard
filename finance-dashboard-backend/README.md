# Finance Dashboard Backend

Backend API for a finance dashboard with:

- Role-based access control (Viewer, Analyst, Admin)
- User management
- Financial records CRUD with filtering, pagination, search, and soft delete
- Dashboard summary analytics (totals, category totals, trends, recent activity)
- Input validation and centralized error handling
- SQLite persistence

## Tech Stack

- Node.js + Express
- SQLite (`sqlite3`)
- JWT authentication
- Zod validation

## Project Structure

```
src/
  app.js
  server.js
  db.js
  constants/
    roles.js
  middlewares/
    auth.js
    authorize.js
    validation.js
    errorHandler.js
  routes/
    auth.routes.js
    users.routes.js
    records.routes.js
    dashboard.routes.js
  utils/
    httpError.js
```

## Setup

1. Install dependencies

```bash
npm install
```

2. Create environment file

```bash
copy .env.example .env
```

3. Start server

```bash
npm start
```

Server runs at `http://localhost:4000` by default.

## Seeded Users

On first run, database seeds three users:

- Admin: `admin` / `admin123`
- Analyst: `analyst` / `analyst123`
- Viewer: `viewer` / `viewer123`

## Authentication

### Login

`POST /auth/login`

```json
{
  "username": "admin",
  "password": "admin123"
}
```

Response contains JWT token:

```json
{
  "token": "<jwt>",
  "expiresIn": "8h",
  "user": {
    "id": 1,
    "username": "admin",
    "fullName": "System Admin",
    "role": "admin"
  }
}
```

Pass token for protected routes:

`Authorization: Bearer <jwt>`

## RBAC Rules

- Viewer
  - Can read records and dashboard summary
  - Cannot create/update/delete records
  - Cannot manage users
- Analyst
  - Can read records and dashboard summary
  - Cannot create/update/delete records
  - Cannot manage users
- Admin
  - Full access to records and user management
  - Can read dashboard summary

## API Endpoints

### Health

- `GET /health`

### Users (Admin only)

- `GET /users?role=viewer|analyst|admin&isActive=true|false`
- `POST /users`
- `PATCH /users/:id`

`POST /users` body:

```json
{
  "username": "financelead",
  "fullName": "Finance Lead",
  "password": "password123",
  "role": "analyst",
  "isActive": true
}
```

### Financial Records

- `GET /records?type=income|expense&category=Food&dateFrom=2026-01-01&dateTo=2026-12-31&page=1&limit=10&search=rent`
- `POST /records` (Admin only)
- `PATCH /records/:id` (Admin only)
- `DELETE /records/:id` (Admin only, soft delete)

`POST /records` body:

```json
{
  "amount": 1200.5,
  "type": "income",
  "category": "Salary",
  "date": "2026-04-01",
  "notes": "April salary"
}
```

### Dashboard Summary

- `GET /dashboard/summary?dateFrom=2026-01-01&dateTo=2026-12-31&trend=monthly|weekly`

Returns:

- total income
- total expense
- net balance
- category-wise totals
- recent activity
- trend data

## Validation and Error Handling

- Request body/query/params validated by Zod
- Standard JSON errors with message and optional details
- HTTP status codes:
  - `400` validation error
  - `401` unauthorized/authentication failure
  - `403` forbidden (RBAC)
  - `404` not found
  - `409` conflict
  - `500` server error

## Notes and Tradeoffs

- Password hashing uses `bcryptjs`
- Records use soft delete via `deleted_at`
- SQLite is file-based and suitable for local/demo use
- For production, consider:
  - refresh tokens/rotation
  - audit logs
  - rate limiting
  - migrations
  - test suite (integration + unit)

