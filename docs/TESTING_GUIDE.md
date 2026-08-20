# Testing Guide — University Course Evaluation System

---

## Test Strategy

This project follows the **testing pyramid** model, allocating the most tests to fast, isolated units and progressively fewer tests at higher integration levels:

```
          /\
         /  \          ← E2E Tests (manual / browser-based)
        /────\           Fewest, slowest, most realistic
       /      \
      /────────\       ← Integration Tests (Supertest + real DB)
     /          \        HTTP-level, full request/response cycle
    /────────────\
   /              \   ← Unit Tests (Jest, mocked DB)
  /────────────────\    Most numerous, fastest, isolated
```

### Unit Tests
Test individual functions and middleware in isolation. The PostgreSQL pool is mocked using `jest.mock()` so tests never touch a real database. Focus: input validation logic, JWT generation/verification helpers, password hashing utilities, and role-guard middleware.

### Integration Tests
Use **Supertest** to fire real HTTP requests against the Express app, connected to a dedicated test database. Each test runs inside a `BEGIN`/`ROLLBACK` transaction so the database is always returned to a clean state. Focus: full request/response cycles for every endpoint, including headers, status codes, and response body shape.

### End-to-End (E2E) Tests
Manual browser-based testing using the walkthrough checklist in the [Security Testing Checklist](#security-testing-checklist) section below. Automated E2E with Playwright is planned for v1.1.

---

## Test Structure

```
backend/src/tests/
├── auth.test.js          # Authentication routes: register, login, /me
├── evaluation.test.js    # Evaluation submission, duplicate prevention, retrieval
├── course.test.js        # Course listing, my-courses, offerings, admin create
└── dashboard.test.js     # Admin dashboard: overview, by-course, by-department,
                          #   by-criterion, individual offering evaluations
```

All test files share a common setup pattern:

```javascript
// Common test setup (in each test file or a shared setupTests.js)
const request = require('supertest');
const app     = require('../../app');

let studentToken;
let adminToken;

beforeAll(async () => {
  // Authenticate test users and cache tokens
  const studentRes = await request(app).post('/api/v1/auth/login')
    .send({ email: 'student@test.edu', password: 'Test1234!' });
  studentToken = studentRes.body.data.token;

  const adminRes = await request(app).post('/api/v1/auth/login')
    .send({ email: 'admin@test.edu', password: 'Admin1234!' });
  adminToken = adminRes.body.data.token;
});

afterAll(async () => {
  await pool.end(); // Close DB connection pool
});
```

---

## Running Tests

```bash
cd backend

# Run the full test suite
npm test

# Run tests and generate a coverage report
npm test -- --coverage

# Run a single test file
npm test -- src/tests/auth.test.js

# Run tests in watch mode (re-runs on file save)
npm test -- --watch

# Run tests matching a specific name pattern
npm test -- --testNamePattern="should return 401"
```

Coverage reports are written to `backend/coverage/`. Open `coverage/lcov-report/index.html` in a browser for the full interactive report.

---

## Test Coverage Goals

| Module | Target Coverage | Notes |
|---|---|---|
| `routes/auth.js` | 90% | Critical path — authentication bugs have the highest impact |
| `routes/evaluations.js` | 85% | Must cover duplicate-submission and anonymous-submission paths |
| `routes/courses.js` | 80% | Admin create paths and student my-courses |
| `routes/dashboard.js` | 80% | All four aggregation endpoints and role-guard enforcement |
| `middleware/auth.js` | 95% | JWT verification is foundational — near-complete coverage required |
| `middleware/isAdmin.js` | 95% | Role guard — must cover valid admin, valid student, and no-token cases |
| `config/db.js` | 60% | Connection pool setup — test the successful-connect path |

Run `npm test -- --coverage` to check current percentages. The Jest configuration in `jest.config.js` sets the `coverageThreshold` to fail the CI build if any module falls below the targets above.

---

## Sample Test Cases

| # | Test Case | Input | Expected Output | Type |
|---|---|---|---|---|
| 1 | Successful user registration | Valid name, email, password, role=`"student"` | `201 Created`, response body contains `token` and `user.id` | Integration |
| 2 | Registration with duplicate email | Email already in `users` table | `409 Conflict`, message: "account with this email already exists" | Integration |
| 3 | Login with correct credentials | Valid email + password | `200 OK`, response body contains `token` and `user.role` | Integration |
| 4 | Login with wrong password | Valid email + incorrect password | `401 Unauthorized`, no token in response | Integration |
| 5 | Access protected route without token | `GET /auth/me` with no `Authorization` header | `401 Unauthorized`, message: "No token provided" | Integration |
| 6 | Successful evaluation submission | Valid `offering_id`, all 5 criteria rated 1–5, valid comment | `201 Created`, response body contains `evaluation.id` and `ratings` array | Integration |
| 7 | Duplicate evaluation submission | Same student, same `offering_id` as an existing evaluation | `409 Conflict`, message: "already submitted an evaluation" | Integration |
| 8 | Evaluation with invalid score | `ratings[0].score = 6` (out of range) | `400 Bad Request`, errors array contains field `ratings[0].score` | Integration |
| 9 | Student accessing admin dashboard | Valid student JWT on `GET /dashboard/stats/overview` | `403 Forbidden`, message indicates insufficient role | Integration |
| 10 | JWT middleware rejects tampered token | Token with modified payload but original signature | `401 Unauthorized`, message: "Invalid or expired token" | Unit |

---

## Security Testing Checklist

Use this checklist for manual security validation before every release. Each item should be tested by hand using a tool such as `curl`, Postman, or a browser DevTools console.

- [ ] **SQL injection on all text input fields** — Submit payloads such as `' OR '1'='1`, `'; DROP TABLE users; --`, and `" OR 1=1 --` into the `email`, `name`, `comment`, and search parameter fields. All should be safely parameterised and return a validation error or empty result — never a database error or unexpected data.

- [ ] **JWT token tampering** — Decode a valid JWT, modify the `role` claim from `"student"` to `"admin"`, re-encode with the original base64 (without re-signing), and attempt to access `GET /dashboard/stats/overview`. The server must reject the tampered token with `401`.

- [ ] **Unauthorized role access — student accessing admin routes** — With a valid student JWT, attempt `GET /dashboard/stats/overview`, `POST /courses`, and `POST /courses/offerings`. All must return `403 Forbidden`.

- [ ] **Rate limiting triggers at threshold** — Using a script or `curl` loop, send more than `RATE_LIMIT_MAX` requests from the same IP within `RATE_LIMIT_WINDOW_MS`. The server must return `429 Too Many Requests` at the threshold and include a `Retry-After` header.

- [ ] **Password brute-force protection** — Attempt `POST /auth/login` with the correct email but 20 incorrect passwords in rapid succession. Rate limiting must kick in before the 101st attempt (per default config) and return `429`.

- [ ] **Evaluation duplicate submission prevention** — Using a student account, submit a valid evaluation for an offering, then immediately attempt to submit another evaluation for the same offering. The second request must return `409 Conflict`.

- [ ] **CORS policy enforcement** — Using a browser `fetch()` or Postman with an `Origin` header set to a domain not in `CORS_ORIGIN`, confirm that the server returns a CORS error (no `Access-Control-Allow-Origin` header, or value does not match the origin).

- [ ] **XSS in comment fields** — Submit an evaluation with `comment` set to `<script>alert('xss')</script>` and `<img src=x onerror=alert(1)>`. Retrieve the comment via the dashboard endpoint. The raw HTML tags should be returned as escaped plain text and must not execute in the browser when rendered.

- [ ] **Missing and expired token rejection** — Make a request to a protected endpoint with: (a) no `Authorization` header, (b) `Authorization: Bearer ` with an empty string, (c) a token signed with a different secret, and (d) a token that has expired (modify `exp` claim or wait for expiry). All four cases must return `401`.

- [ ] **Student cannot view another student's evaluations** — Using Student A's token, attempt to access Student B's evaluation history via `GET /evaluations/my` with a manipulated request (e.g., passing a different `student_id` as a query parameter). The endpoint must always return only the authenticated user's own data, derived from the JWT payload — not from any user-supplied identifier.

---

## Manual Testing with curl

The following `curl` commands let you exercise the API end-to-end from a terminal. Replace tokens and IDs with actual values returned from previous requests.

### 1. Register a new student account

```bash
curl -s -X POST http://localhost:5000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Student",
    "email": "test.student@university.edu",
    "password": "TestPass123!",
    "role": "student"
  }' | jq .
```

**Expected:** `201 Created` with a `token` in the response body.

---

### 2. Log in and capture the token

```bash
TOKEN=$(curl -s -X POST http://localhost:5000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test.student@university.edu",
    "password": "TestPass123!"
  }' | jq -r '.data.token')

echo "Token: $TOKEN"
```

**Expected:** The `$TOKEN` variable is populated with the JWT string.

---

### 3. Get the current student's enrolled courses

```bash
curl -s -X GET http://localhost:5000/api/v1/courses/my-courses \
  -H "Authorization: Bearer $TOKEN" | jq .
```

**Expected:** `200 OK` with a `courses` array showing the current semester's enrolled offerings. Each item includes `offering_id` and `has_submitted_evaluation`.

---

### 4. Submit an evaluation

Replace `11` with an actual `offering_id` from the previous response.

```bash
curl -s -X POST http://localhost:5000/api/v1/evaluations \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "offering_id": 11,
    "is_anonymous": true,
    "comment": "Great course, highly recommend.",
    "ratings": [
      { "criterion_id": 1, "score": 5 },
      { "criterion_id": 2, "score": 4 },
      { "criterion_id": 3, "score": 4 },
      { "criterion_id": 4, "score": 3 },
      { "criterion_id": 5, "score": 5 }
    ]
  }' | jq .
```

**Expected:** `201 Created` with the submitted evaluation object.  
Running this command a second time must return `409 Conflict`.

---

### 5. Get dashboard overview (admin)

```bash
ADMIN_TOKEN=$(curl -s -X POST http://localhost:5000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@university.edu",
    "password": "Admin1234!"
  }' | jq -r '.data.token')

curl -s -X GET http://localhost:5000/api/v1/dashboard/stats/overview \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq .
```

**Expected:** `200 OK` with the `overview` object containing `total_courses`, `total_students`, `total_evaluations_submitted`, and `overall_response_rate`.  
Repeating this request with `$TOKEN` (the student token) must return `403 Forbidden`.
