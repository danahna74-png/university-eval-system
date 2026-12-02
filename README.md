# University Course Evaluation System

![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?style=flat-square&logo=node.js&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15%2B-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)
![Version](https://img.shields.io/badge/Version-1.0.0-blue?style=flat-square)

---

## Overview

The **University Course Evaluation System** is a full-stack web application that enables universities to collect, store, and analyse structured feedback on their courses. Students submit evaluations — anonymously or with attribution — at the end of each semester, rating courses across multiple pedagogical criteria and leaving written commentary. Academic administrators access a real-time analytics dashboard that aggregates responses by course, department, and criterion, giving institutions actionable insight to improve teaching quality and curriculum design.

**Who uses it:**

- **Students** — Provide honest, structured feedback on the courses they are enrolled in each semester.
- **Academic Administrators** — Monitor evaluation response rates, drill into aggregated ratings, and export data for accreditation and quality-assurance reporting.

**Key value proposition:** A lightweight, self-hosted alternative to expensive third-party survey platforms, built specifically for academic evaluation workflows with strong privacy defaults and zero external service dependencies.

---

## Features

| **Student Features** | **Admin Features** |
|---|---|
| View enrolled courses per semester | Real-time dashboard with analytics |
| Submit anonymous or named evaluations | Average ratings by course, department, and criterion |
| Rate courses on multiple criteria (1–5 stars) | Response rate tracking per course offering |
| Add free-text written comments | Export-ready data tables (CSV-friendly JSON) |
| View personal evaluation submission history | Anonymized student response viewer |

---

## Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| Backend | Node.js 18+ / Express 4 | REST API server — handles routing, middleware, and business logic |
| Database | PostgreSQL 15+ | Relational data store — enforces referential integrity via foreign keys |
| Auth | JWT + bcryptjs | Stateless authentication and secure password hashing |
| Frontend | Vanilla HTML / CSS / JS | Zero-dependency UI — no framework required, works in any modern browser |
| Security | Helmet, express-rate-limit, CORS | HTTP header hardening, brute-force throttling, cross-origin control |
| Testing | Jest + Supertest | Unit and integration test suite with coverage reporting |

---

## Project Structure

```
university-eval-system/
├── backend/                        # Express API server
│   ├── src/
│   │   ├── config/
│   │   │   └── db.js               # PostgreSQL connection pool (pg)
│   │   ├── db/
│   │   │   ├── schema.sql          # Full DDL: tables, indexes, constraints
│   │   │   └── seed.sql            # Demo data: users, courses, offerings
│   │   ├── middleware/
│   │   │   ├── auth.js             # JWT verification middleware
│   │   │   └── isAdmin.js          # Role-based access guard (admin only)
│   │   ├── routes/
│   │   │   ├── auth.js             # POST /auth/register, /auth/login, GET /auth/me
│   │   │   ├── courses.js          # Course and offering CRUD endpoints
│   │   │   ├── evaluations.js      # Evaluation submission and retrieval
│   │   │   └── dashboard.js        # Admin analytics aggregation endpoints
│   │   ├── tests/
│   │   │   ├── auth.test.js        # Authentication route tests
│   │   │   ├── course.test.js      # Course endpoint tests
│   │   │   ├── evaluation.test.js  # Evaluation flow tests
│   │   │   └── dashboard.test.js   # Dashboard stats tests
│   │   └── app.js                  # Express app factory (middleware stack)
│   ├── server.js                   # Entry point — binds to PORT
│   ├── .env.example                # Environment variable template
│   ├── jest.config.js              # Jest configuration
│   └── package.json
├── frontend/                       # Static browser UI
│   ├── index.html                  # Login / landing page
│   ├── register.html               # Student / admin registration
│   ├── dashboard.html              # Admin analytics dashboard
│   ├── student.html                # Student course & evaluation view
│   ├── css/
│   │   └── styles.css              # Application stylesheet
│   └── js/
│       ├── api.js                  # Fetch wrapper with auth header injection
│       ├── auth.js                 # Login / logout / token management
│       ├── dashboard.js            # Admin dashboard render logic
│       └── student.js              # Student evaluation form logic
├── docs/
│   ├── API_DOCUMENTATION.md        # Full endpoint reference
│   ├── AI_INTEGRATION_REPORT.md    # Responsible AI usage log
│   └── TESTING_GUIDE.md            # Test strategy and checklist
└── README.md                       # This file
```

---

## Prerequisites

Before running this project, ensure the following are installed on your system:

- **Node.js** >= 18.0.0 — [nodejs.org](https://nodejs.org)
- **PostgreSQL** >= 15.0 — [postgresql.org](https://www.postgresql.org)
- **npm** >= 9.0.0 — bundled with Node.js 18+

---

## Installation & Setup

Follow these steps in order to get the system running locally.

**1. Clone the repository**

```bash
git clone https://github.com/danahna74-png/university-eval-system.git
cd university-eval-system
```

**2. Install backend dependencies**

```bash
cd backend
npm install
```

**3. Configure environment variables**

```bash
cp .env.example .env
```

Open `.env` in your editor and fill in the values for your local PostgreSQL instance and a secure JWT secret. See the [Environment Variables](#environment-variables) section below for full descriptions.

**4. Create the PostgreSQL database**

```bash
createdb university_eval
```

**5. Run the database schema**

This creates all tables, indexes, and constraints.

```bash
psql -d university_eval -f src/db/schema.sql
```

**6. Load seed data**

This populates the database with demo users, courses, departments, semesters, and evaluation criteria so you can explore the system immediately.

```bash
psql -d university_eval -f src/db/seed.sql
```

**7. Start the backend development server**

```bash
npm run dev
```

The API will be available at `http://localhost:5000`. You should see `Server running on port 5000` and `Database connected` in the console.

**8. Open the frontend**

Open `frontend/index.html` directly in your browser, or serve it with a static file server:

```bash
npx serve ../frontend
```

**Demo credentials (from seed data — for local testing only; change or remove them before any real deployment):**

| Role | Email | Password |
|---|---|---|
| Admin | admin@university.edu | Admin1234! |
| Student | student@university.edu | Student1234! |

---

## Environment Variables

All variables are defined in `backend/.env.example`. Copy this file to `backend/.env` before starting the server.

| Variable | Example Value | Description |
|---|---|---|
| `PORT` | `5000` | Port the Express server listens on |
| `NODE_ENV` | `development` | Runtime environment (`development` / `production` / `test`) |
| `DB_HOST` | `localhost` | PostgreSQL server hostname |
| `DB_PORT` | `5432` | PostgreSQL server port |
| `DB_NAME` | `university_eval` | Name of the PostgreSQL database |
| `DB_USER` | `postgres` | PostgreSQL username |
| `DB_PASSWORD` | `your_password` | PostgreSQL user password |
| `JWT_SECRET` | `change_this_to_a_long_random_string` | Secret key used to sign JWT tokens (min. 32 characters recommended) |
| `JWT_EXPIRES_IN` | `24h` | JWT token lifetime (e.g. `1h`, `24h`, `7d`) |
| `BCRYPT_ROUNDS` | `12` | bcrypt salt rounds — higher is more secure but slower |
| `RATE_LIMIT_WINDOW_MS` | `900000` | Rate-limit time window in milliseconds (default: 15 minutes) |
| `RATE_LIMIT_MAX` | `100` | Maximum requests per IP per window |
| `CORS_ORIGIN` | `http://localhost:3000` | Allowed CORS origin for browser requests |

---

## API Reference

Full documentation is available in [`docs/API_DOCUMENTATION.md`](docs/API_DOCUMENTATION.md). Quick reference below.

**Base URL:** `http://localhost:5000/api/v1`  
**Auth:** All protected endpoints require `Authorization: Bearer <token>` header.

### Auth Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/auth/register` | None | Register a new student or admin account |
| `POST` | `/auth/login` | None | Authenticate and receive a JWT token |
| `GET` | `/auth/me` | Required | Get the currently authenticated user's profile |

### Course Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/courses` | Required | List all courses in the system |
| `GET` | `/courses/my-courses` | Required (Student) | List courses the current student is enrolled in |
| `GET` | `/courses/:id/offerings` | Required | Get all semester offerings for a specific course |
| `POST` | `/courses` | Admin | Create a new course |
| `POST` | `/courses/offerings` | Admin | Create a new course offering (course + semester) |

### Evaluation Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/evaluations/criteria` | Required | List all evaluation criteria (e.g. "Teaching Quality") |
| `POST` | `/evaluations` | Required (Student) | Submit an evaluation for a course offering |
| `GET` | `/evaluations/my` | Required (Student) | List all evaluations submitted by the current student |

### Dashboard Endpoints (Admin Only)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/dashboard/stats/overview` | Admin | System-wide totals: courses, students, evaluations, response rate |
| `GET` | `/dashboard/stats/by-course` | Admin | Average ratings and response counts grouped by course |
| `GET` | `/dashboard/stats/by-department` | Admin | Average ratings grouped by academic department |
| `GET` | `/dashboard/stats/by-criterion` | Admin | Average ratings grouped by evaluation criterion |
| `GET` | `/dashboard/evaluations/:offering_id` | Admin | All anonymized evaluations for a specific offering |

---

## Running Tests

```bash
cd backend

# Run the full test suite
npm test

# Run tests with coverage report
npm test -- --coverage

# Run a specific test file
npm test -- src/tests/auth.test.js
```

The test suite covers:

- **Auth routes** — Registration validation, login success/failure, JWT issuance, protected route access.
- **Course routes** — Listing courses, fetching offerings, admin-only create operations.
- **Evaluation routes** — Criteria listing, evaluation submission (valid/duplicate/invalid), personal history.
- **Dashboard routes** — All statistics aggregation endpoints with role-guard enforcement.

See [`docs/TESTING_GUIDE.md`](docs/TESTING_GUIDE.md) for the full test strategy, coverage goals, security checklist, and `curl` examples.

---

## Security Measures

The following security controls are implemented throughout the system:

1. **Password hashing** — All passwords are hashed using `bcryptjs` with a configurable number of salt rounds (default: 12) before storage. Plain-text passwords are never persisted.
2. **JWT authentication** — Stateless authentication using signed JSON Web Tokens. Tokens are verified on every protected request using a middleware guard.
3. **Rate limiting** — `express-rate-limit` restricts the number of requests per IP address per time window, protecting against brute-force and denial-of-service attacks.
4. **HTTP security headers** — `helmet` sets a comprehensive suite of security-related HTTP response headers (CSP, HSTS, X-Frame-Options, X-Content-Type-Options, etc.).
5. **Parameterized SQL queries** — All database interactions use parameterized queries via the `pg` driver, fully preventing SQL injection attacks.
6. **Input validation** — Request bodies are validated on every endpoint before reaching the database layer. Invalid or unexpected fields are rejected with descriptive error messages.
7. **CORS policy** — Cross-Origin Resource Sharing is configured to allow requests only from the explicitly whitelisted frontend origin (`CORS_ORIGIN`).
8. **Role-based access control** — Admin-only routes are protected by an `isAdmin` middleware that verifies the `role` claim in the JWT. Students cannot access dashboard or management endpoints.
9. **Evaluation anonymisation** — When a student submits anonymously, the student identifier is never stored alongside the response. The admin view returns only anonymised data.
10. **Environment secret isolation** — All sensitive configuration (DB credentials, JWT secret) is loaded from environment variables and never hard-coded or committed to source control.

---

## Responsible AI Notice

This project was scaffolded with the assistance of **IBM Bob** (an AI assistant powered by Claude). AI contributions included initial schema design, Express route scaffolding, test case generation, and this documentation. All AI-generated artefacts were reviewed, tested, and approved by a human developer before being incorporated into the codebase. No AI-generated code was shipped without human verification.

For a detailed log of AI contributions and human decision points, see [`docs/AI_INTEGRATION_REPORT.md`](docs/AI_INTEGRATION_REPORT.md).

---

## License

This project is licensed under the **MIT License**.

```
MIT License

Copyright (c) 2025 Danah Nasser Aldawsari

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
```
