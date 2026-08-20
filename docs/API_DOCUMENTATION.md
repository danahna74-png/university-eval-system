# API Documentation — University Course Evaluation System

**Base URL:** `http://localhost:5000/api/v1`  
**Format:** All requests and responses use `application/json`.  
**Version:** 1.0.0

---

## Authentication

Protected endpoints require a valid JWT token issued by `POST /auth/login`. Include the token in every request as a Bearer token in the `Authorization` header:

```
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

Tokens expire according to the `JWT_EXPIRES_IN` environment variable (default: `24h`). After expiry, the client must re-authenticate via `POST /auth/login`.

**Role levels:**

| Role | Description |
|---|---|
| `student` | Can submit and view their own evaluations; view enrolled courses |
| `admin` | Full access including dashboard and course management |

---

## Error Response Format

All error responses follow a consistent envelope structure:

```json
{
  "success": false,
  "message": "Human-readable error description",
  "errors": [
    {
      "field": "email",
      "message": "Must be a valid email address"
    }
  ]
}
```

- `success` — Always `false` for error responses.
- `message` — A top-level summary of the error.
- `errors` — An array of field-level validation errors (may be empty for non-validation errors).

---

## Endpoints

---

## Auth

### POST /auth/register

**Description:** Creates a new user account. The `role` field determines whether the account has student or admin access. In production environments, admin registration should be restricted to internal tooling.

**Authentication:** None required.

#### Request Body

| Field | Type | Required | Description |
|---|---|---|---|
| `name` | `string` | Yes | Full display name of the user (2–100 characters) |
| `email` | `string` | Yes | Valid university email address; must be unique in the system |
| `password` | `string` | Yes | Password with a minimum of 8 characters |
| `role` | `string` | No | Account role: `"student"` (default) or `"admin"` |

#### Example Request

```json
POST /api/v1/auth/register
Content-Type: application/json

{
  "name": "Jane Smith",
  "email": "jane.smith@university.edu",
  "password": "SecurePass123!",
  "role": "student"
}
```

#### Example Response — 201 Created

```json
{
  "success": true,
  "message": "Account created successfully",
  "data": {
    "user": {
      "id": 14,
      "name": "Jane Smith",
      "email": "jane.smith@university.edu",
      "role": "student",
      "created_at": "2025-01-15T10:30:00.000Z"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6MTQsInJvbGUiOiJzdHVkZW50IiwiaWF0IjoxNzA1MzEwNjAwfQ.abc123"
  }
}
```

#### Example Response — 409 Conflict (email already registered)

```json
{
  "success": false,
  "message": "An account with this email address already exists",
  "errors": []
}
```

#### Example Response — 400 Bad Request (validation failure)

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    { "field": "email", "message": "Must be a valid email address" },
    { "field": "password", "message": "Password must be at least 8 characters" }
  ]
}
```

---

### POST /auth/login

**Description:** Authenticates an existing user and returns a signed JWT token. The token must be included in the `Authorization` header of all subsequent requests to protected endpoints.

**Authentication:** None required.

#### Request Body

| Field | Type | Required | Description |
|---|---|---|---|
| `email` | `string` | Yes | The registered email address |
| `password` | `string` | Yes | The account password |

#### Example Request

```json
POST /api/v1/auth/login
Content-Type: application/json

{
  "email": "jane.smith@university.edu",
  "password": "SecurePass123!"
}
```

#### Example Response — 200 OK

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6MTQsInJvbGUiOiJzdHVkZW50IiwiaWF0IjoxNzA1MzEwNjAwfQ.abc123",
    "expires_in": "24h",
    "user": {
      "id": 14,
      "name": "Jane Smith",
      "email": "jane.smith@university.edu",
      "role": "student"
    }
  }
}
```

#### Example Response — 401 Unauthorized

```json
{
  "success": false,
  "message": "Invalid email or password",
  "errors": []
}
```

---

### GET /auth/me

**Description:** Returns the profile of the currently authenticated user based on the JWT token provided in the request header. Useful for bootstrapping the frontend session after a page refresh.

**Authentication:** Required (any role).

#### Required Headers

```
Authorization: Bearer <token>
```

#### Example Request

```
GET /api/v1/auth/me
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

#### Example Response — 200 OK

```json
{
  "success": true,
  "data": {
    "user": {
      "id": 14,
      "name": "Jane Smith",
      "email": "jane.smith@university.edu",
      "role": "student",
      "created_at": "2025-01-15T10:30:00.000Z"
    }
  }
}
```

#### Example Response — 401 Unauthorized (missing or invalid token)

```json
{
  "success": false,
  "message": "Access denied. No token provided.",
  "errors": []
}
```

---

## Courses

### GET /courses

**Description:** Returns a list of all courses registered in the system, including department metadata. Available to all authenticated users.

**Authentication:** Required (any role).

#### Query Parameters

| Parameter | Type | Required | Description |
|---|---|---|---|
| `department_id` | `integer` | No | Filter courses by department ID |
| `search` | `string` | No | Partial name search (case-insensitive) |

#### Example Request

```
GET /api/v1/courses?department_id=3
Authorization: Bearer <token>
```

#### Example Response — 200 OK

```json
{
  "success": true,
  "data": {
    "courses": [
      {
        "id": 1,
        "code": "CS101",
        "name": "Introduction to Computer Science",
        "department_id": 3,
        "department_name": "Computer Science",
        "credits": 3
      },
      {
        "id": 2,
        "code": "CS201",
        "name": "Data Structures and Algorithms",
        "department_id": 3,
        "department_name": "Computer Science",
        "credits": 4
      }
    ],
    "total": 2
  }
}
```

---

### GET /courses/my-courses

**Description:** Returns the list of course offerings the authenticated student is currently enrolled in, for the active semester. Only accessible to users with the `student` role.

**Authentication:** Required (student only).

#### Example Request

```
GET /api/v1/courses/my-courses
Authorization: Bearer <token>
```

#### Example Response — 200 OK

```json
{
  "success": true,
  "data": {
    "semester": {
      "id": 4,
      "name": "Spring 2025",
      "start_date": "2025-01-15",
      "end_date": "2025-05-31",
      "is_active": true
    },
    "courses": [
      {
        "offering_id": 11,
        "course_id": 1,
        "course_code": "CS101",
        "course_name": "Introduction to Computer Science",
        "instructor_name": "Dr. Alan Turing",
        "department_name": "Computer Science",
        "credits": 3,
        "has_submitted_evaluation": false
      },
      {
        "offering_id": 14,
        "course_id": 5,
        "course_code": "MATH201",
        "course_name": "Linear Algebra",
        "instructor_name": "Prof. Emmy Noether",
        "department_name": "Mathematics",
        "credits": 4,
        "has_submitted_evaluation": true
      }
    ]
  }
}
```

---

### GET /courses/:id/offerings

**Description:** Returns all semester offerings for a specific course, including the semester name, date range, and active status.

**Authentication:** Required (any role).

#### Path Parameters

| Parameter | Type | Description |
|---|---|---|
| `id` | `integer` | The unique ID of the course |

#### Example Request

```
GET /api/v1/courses/1/offerings
Authorization: Bearer <token>
```

#### Example Response — 200 OK

```json
{
  "success": true,
  "data": {
    "course": {
      "id": 1,
      "code": "CS101",
      "name": "Introduction to Computer Science"
    },
    "offerings": [
      {
        "offering_id": 11,
        "semester_id": 4,
        "semester_name": "Spring 2025",
        "start_date": "2025-01-15",
        "end_date": "2025-05-31",
        "is_active": true,
        "instructor_name": "Dr. Alan Turing",
        "enrolled_count": 42,
        "evaluation_count": 28
      },
      {
        "offering_id": 7,
        "semester_id": 3,
        "semester_name": "Fall 2024",
        "start_date": "2024-09-01",
        "end_date": "2024-12-20",
        "is_active": false,
        "instructor_name": "Dr. Alan Turing",
        "enrolled_count": 38,
        "evaluation_count": 31
      }
    ]
  }
}
```

---

### POST /courses

**Description:** Creates a new course in the system. Admin-only operation.

**Authentication:** Required (admin only).

#### Request Body

| Field | Type | Required | Description |
|---|---|---|---|
| `code` | `string` | Yes | Unique course code (e.g. `"CS301"`); max 20 characters |
| `name` | `string` | Yes | Full course name; max 200 characters |
| `department_id` | `integer` | Yes | ID of the department this course belongs to |
| `credits` | `integer` | Yes | Credit hours (1–6) |
| `description` | `string` | No | Optional course description |

#### Example Request

```json
POST /api/v1/courses
Authorization: Bearer <admin_token>
Content-Type: application/json

{
  "code": "CS401",
  "name": "Machine Learning",
  "department_id": 3,
  "credits": 4,
  "description": "Foundations of supervised and unsupervised learning algorithms."
}
```

#### Example Response — 201 Created

```json
{
  "success": true,
  "message": "Course created successfully",
  "data": {
    "course": {
      "id": 18,
      "code": "CS401",
      "name": "Machine Learning",
      "department_id": 3,
      "department_name": "Computer Science",
      "credits": 4,
      "description": "Foundations of supervised and unsupervised learning algorithms.",
      "created_at": "2025-01-20T09:00:00.000Z"
    }
  }
}
```

---

### POST /courses/offerings

**Description:** Creates a new course offering by associating a course with a semester and an instructor. Admin-only operation.

**Authentication:** Required (admin only).

#### Request Body

| Field | Type | Required | Description |
|---|---|---|---|
| `course_id` | `integer` | Yes | ID of the course to offer |
| `semester_id` | `integer` | Yes | ID of the semester in which to offer the course |
| `instructor_name` | `string` | Yes | Name of the instructor delivering this offering |

#### Example Request

```json
POST /api/v1/courses/offerings
Authorization: Bearer <admin_token>
Content-Type: application/json

{
  "course_id": 18,
  "semester_id": 4,
  "instructor_name": "Dr. Grace Hopper"
}
```

#### Example Response — 201 Created

```json
{
  "success": true,
  "message": "Course offering created successfully",
  "data": {
    "offering": {
      "offering_id": 22,
      "course_id": 18,
      "course_name": "Machine Learning",
      "semester_id": 4,
      "semester_name": "Spring 2025",
      "instructor_name": "Dr. Grace Hopper",
      "created_at": "2025-01-20T09:05:00.000Z"
    }
  }
}
```

---

## Evaluations

### GET /evaluations/criteria

**Description:** Returns the list of all evaluation criteria used in the rating form (e.g. "Teaching Quality", "Course Content", "Assessment Fairness"). These criteria are pre-configured by administrators and are the same for all course evaluations.

**Authentication:** Required (any role).

#### Example Request

```
GET /api/v1/evaluations/criteria
Authorization: Bearer <token>
```

#### Example Response — 200 OK

```json
{
  "success": true,
  "data": {
    "criteria": [
      {
        "id": 1,
        "name": "Teaching Quality",
        "description": "Clarity of instruction, ability to explain complex topics",
        "weight": 1.0
      },
      {
        "id": 2,
        "name": "Course Content",
        "description": "Relevance, depth, and organisation of course material",
        "weight": 1.0
      },
      {
        "id": 3,
        "name": "Assessment Fairness",
        "description": "Whether exams and assignments reflect course material",
        "weight": 1.0
      },
      {
        "id": 4,
        "name": "Workload Balance",
        "description": "Appropriateness of the work required relative to credit hours",
        "weight": 1.0
      },
      {
        "id": 5,
        "name": "Overall Satisfaction",
        "description": "General satisfaction with the course experience",
        "weight": 1.5
      }
    ]
  }
}
```

---

### POST /evaluations

**Description:** Submits a new evaluation for a course offering. A student may only submit one evaluation per offering. Duplicate submissions are rejected with a `409 Conflict`. The `is_anonymous` flag controls whether the student's identity is stored alongside the response — when `true`, the `student_id` is not recorded.

**Authentication:** Required (student only).

#### Request Body

| Field | Type | Required | Description |
|---|---|---|---|
| `offering_id` | `integer` | Yes | ID of the course offering being evaluated |
| `is_anonymous` | `boolean` | No | If `true`, student identity is not stored (default: `true`) |
| `ratings` | `array` | Yes | Array of criterion rating objects (see below) |
| `comment` | `string` | No | Free-text written feedback (max 2000 characters) |

**Ratings array object:**

| Field | Type | Required | Description |
|---|---|---|---|
| `criterion_id` | `integer` | Yes | ID of the criterion being rated |
| `score` | `integer` | Yes | Rating value from `1` (poor) to `5` (excellent) |

#### Example Request

```json
POST /api/v1/evaluations
Authorization: Bearer <student_token>
Content-Type: application/json

{
  "offering_id": 11,
  "is_anonymous": true,
  "comment": "The lectures were well-structured and the professor was very responsive to questions during office hours. The workload was manageable, though the final project rubric could be clearer.",
  "ratings": [
    { "criterion_id": 1, "score": 5 },
    { "criterion_id": 2, "score": 4 },
    { "criterion_id": 3, "score": 4 },
    { "criterion_id": 4, "score": 3 },
    { "criterion_id": 5, "score": 5 }
  ]
}
```

#### Example Response — 201 Created

```json
{
  "success": true,
  "message": "Evaluation submitted successfully",
  "data": {
    "evaluation": {
      "id": 87,
      "offering_id": 11,
      "is_anonymous": true,
      "submitted_at": "2025-05-20T14:22:00.000Z",
      "ratings": [
        { "criterion_id": 1, "criterion_name": "Teaching Quality", "score": 5 },
        { "criterion_id": 2, "criterion_name": "Course Content", "score": 4 },
        { "criterion_id": 3, "criterion_name": "Assessment Fairness", "score": 4 },
        { "criterion_id": 4, "criterion_name": "Workload Balance", "score": 3 },
        { "criterion_id": 5, "criterion_name": "Overall Satisfaction", "score": 5 }
      ]
    }
  }
}
```

#### Example Response — 409 Conflict (already submitted)

```json
{
  "success": false,
  "message": "You have already submitted an evaluation for this course offering",
  "errors": []
}
```

#### Example Response — 400 Bad Request (invalid score)

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    { "field": "ratings[3].score", "message": "Score must be an integer between 1 and 5" }
  ]
}
```

---

### GET /evaluations/my

**Description:** Returns a list of all evaluations submitted by the currently authenticated student, across all semesters and courses.

**Authentication:** Required (student only).

#### Example Request

```
GET /api/v1/evaluations/my
Authorization: Bearer <student_token>
```

#### Example Response — 200 OK

```json
{
  "success": true,
  "data": {
    "evaluations": [
      {
        "evaluation_id": 87,
        "offering_id": 11,
        "course_code": "CS101",
        "course_name": "Introduction to Computer Science",
        "semester_name": "Spring 2025",
        "instructor_name": "Dr. Alan Turing",
        "is_anonymous": true,
        "submitted_at": "2025-05-20T14:22:00.000Z",
        "average_score": 4.2,
        "comment": "The lectures were well-structured..."
      },
      {
        "evaluation_id": 63,
        "offering_id": 8,
        "course_code": "MATH201",
        "course_name": "Linear Algebra",
        "semester_name": "Fall 2024",
        "instructor_name": "Prof. Emmy Noether",
        "is_anonymous": false,
        "submitted_at": "2024-12-10T09:15:00.000Z",
        "average_score": 4.8,
        "comment": "Excellent course. Challenging but highly rewarding."
      }
    ],
    "total": 2
  }
}
```

---

## Dashboard (Admin Only)

All dashboard endpoints require an authenticated session with the `admin` role. Requests from `student` accounts will receive a `403 Forbidden` response.

---

### GET /dashboard/stats/overview

**Description:** Returns system-wide aggregate statistics: total counts of courses, active students, evaluations submitted, and the overall response rate percentage.

**Authentication:** Required (admin only).

#### Example Request

```
GET /api/v1/dashboard/stats/overview
Authorization: Bearer <admin_token>
```

#### Example Response — 200 OK

```json
{
  "success": true,
  "data": {
    "overview": {
      "total_courses": 42,
      "total_students": 1204,
      "total_evaluations_submitted": 3871,
      "active_semester": "Spring 2025",
      "current_semester_enrollments": 2150,
      "current_semester_evaluations": 1143,
      "overall_response_rate": 53.2,
      "average_rating_all_time": 3.87
    }
  }
}
```

---

### GET /dashboard/stats/by-course

**Description:** Returns evaluation statistics aggregated by course, including average score per course and the response rate for the current semester. Results are sorted by average score descending.

**Authentication:** Required (admin only).

#### Query Parameters

| Parameter | Type | Required | Description |
|---|---|---|---|
| `semester_id` | `integer` | No | Filter by semester (defaults to active semester) |
| `department_id` | `integer` | No | Filter by department |
| `limit` | `integer` | No | Number of records to return (default: 50, max: 200) |

#### Example Response — 200 OK

```json
{
  "success": true,
  "data": {
    "semester": "Spring 2025",
    "courses": [
      {
        "course_id": 5,
        "course_code": "MATH201",
        "course_name": "Linear Algebra",
        "department_name": "Mathematics",
        "instructor_name": "Prof. Emmy Noether",
        "offering_id": 14,
        "enrolled_count": 56,
        "evaluation_count": 51,
        "response_rate": 91.1,
        "average_score": 4.72,
        "scores_by_criterion": {
          "Teaching Quality": 4.90,
          "Course Content": 4.80,
          "Assessment Fairness": 4.65,
          "Workload Balance": 4.50,
          "Overall Satisfaction": 4.75
        }
      },
      {
        "course_id": 1,
        "course_code": "CS101",
        "course_name": "Introduction to Computer Science",
        "department_name": "Computer Science",
        "instructor_name": "Dr. Alan Turing",
        "offering_id": 11,
        "enrolled_count": 42,
        "evaluation_count": 28,
        "response_rate": 66.7,
        "average_score": 4.20,
        "scores_by_criterion": {
          "Teaching Quality": 4.50,
          "Course Content": 4.25,
          "Assessment Fairness": 4.10,
          "Workload Balance": 3.75,
          "Overall Satisfaction": 4.40
        }
      }
    ],
    "total": 2
  }
}
```

---

### GET /dashboard/stats/by-department

**Description:** Returns evaluation statistics aggregated at the department level, showing average scores and response rates across all courses within each department for the selected semester.

**Authentication:** Required (admin only).

#### Example Response — 200 OK

```json
{
  "success": true,
  "data": {
    "semester": "Spring 2025",
    "departments": [
      {
        "department_id": 2,
        "department_name": "Mathematics",
        "course_count": 8,
        "total_enrollments": 310,
        "total_evaluations": 268,
        "response_rate": 86.5,
        "average_score": 4.55
      },
      {
        "department_id": 3,
        "department_name": "Computer Science",
        "course_count": 14,
        "total_enrollments": 780,
        "total_evaluations": 490,
        "response_rate": 62.8,
        "average_score": 3.95
      }
    ]
  }
}
```

---

### GET /dashboard/stats/by-criterion

**Description:** Returns system-wide average scores for each evaluation criterion across all courses and semesters. Useful for identifying which dimensions of teaching quality are consistently strong or weak.

**Authentication:** Required (admin only).

#### Example Response — 200 OK

```json
{
  "success": true,
  "data": {
    "criteria_averages": [
      {
        "criterion_id": 1,
        "criterion_name": "Teaching Quality",
        "average_score": 4.12,
        "total_ratings": 3871
      },
      {
        "criterion_id": 2,
        "criterion_name": "Course Content",
        "average_score": 3.98,
        "total_ratings": 3871
      },
      {
        "criterion_id": 3,
        "criterion_name": "Assessment Fairness",
        "average_score": 3.74,
        "total_ratings": 3871
      },
      {
        "criterion_id": 4,
        "criterion_name": "Workload Balance",
        "average_score": 3.55,
        "total_ratings": 3871
      },
      {
        "criterion_id": 5,
        "criterion_name": "Overall Satisfaction",
        "average_score": 3.95,
        "total_ratings": 3871
      }
    ]
  }
}
```

---

### GET /dashboard/evaluations/:offering_id

**Description:** Returns all individual evaluation submissions for a specific course offering in anonymized form. When a student submitted with `is_anonymous: true`, the `student_identifier` field is `null`. For named submissions, a truncated identifier is shown (never the full name or email).

**Authentication:** Required (admin only).

#### Path Parameters

| Parameter | Type | Description |
|---|---|---|
| `offering_id` | `integer` | ID of the course offering |

#### Example Request

```
GET /api/v1/dashboard/evaluations/11
Authorization: Bearer <admin_token>
```

#### Example Response — 200 OK

```json
{
  "success": true,
  "data": {
    "offering": {
      "offering_id": 11,
      "course_code": "CS101",
      "course_name": "Introduction to Computer Science",
      "semester_name": "Spring 2025",
      "instructor_name": "Dr. Alan Turing"
    },
    "evaluations": [
      {
        "evaluation_id": 87,
        "is_anonymous": true,
        "student_identifier": null,
        "submitted_at": "2025-05-20T14:22:00.000Z",
        "comment": "The lectures were well-structured and the professor was very responsive.",
        "ratings": [
          { "criterion_name": "Teaching Quality", "score": 5 },
          { "criterion_name": "Course Content", "score": 4 },
          { "criterion_name": "Assessment Fairness", "score": 4 },
          { "criterion_name": "Workload Balance", "score": 3 },
          { "criterion_name": "Overall Satisfaction", "score": 5 }
        ]
      },
      {
        "evaluation_id": 88,
        "is_anonymous": false,
        "student_identifier": "J.S. (ID: ***14)",
        "submitted_at": "2025-05-21T10:05:00.000Z",
        "comment": "Good course overall. The lab sessions could be longer.",
        "ratings": [
          { "criterion_name": "Teaching Quality", "score": 4 },
          { "criterion_name": "Course Content", "score": 4 },
          { "criterion_name": "Assessment Fairness", "score": 3 },
          { "criterion_name": "Workload Balance", "score": 4 },
          { "criterion_name": "Overall Satisfaction", "score": 4 }
        ]
      }
    ],
    "total": 28
  }
}
```

---

## HTTP Status Codes

| Code | Status | Meaning in This API |
|---|---|---|
| `200` | OK | Request succeeded; response body contains requested data |
| `201` | Created | A new resource was successfully created (register, submit evaluation, create course) |
| `400` | Bad Request | Request body failed validation; `errors` array contains field-level details |
| `401` | Unauthorized | Token missing, malformed, or expired; re-authenticate via `/auth/login` |
| `403` | Forbidden | Token is valid but the user's role does not have permission for this action |
| `404` | Not Found | The requested resource (course, evaluation, offering) does not exist |
| `409` | Conflict | A duplicate resource conflict — e.g. email already registered or evaluation already submitted |
| `429` | Too Many Requests | Rate limit exceeded; wait until the window resets (see `Retry-After` header) |
| `500` | Internal Server Error | Unexpected server-side error; check server logs for details |
