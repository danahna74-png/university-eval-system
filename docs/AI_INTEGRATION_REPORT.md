# AI Integration Report

## Project: University Course Evaluation System
## AI Tool Used: IBM Bob (Powered by Claude)
## Date: 2025
## Author: [Developer Name]

---

## 1. Executive Summary

This report documents the use of AI assistance throughout the software development life cycle (SDLC) of the University Course Evaluation System. IBM Bob, an AI assistant powered by Claude and integrated into the IBM developer environment, was engaged at every major phase of the project — from initial requirements analysis through to documentation authoring.

The engagement model followed a strict **Human-in-the-Loop (HITL)** approach: the AI produced candidate artefacts (schema designs, code scaffolding, test suites, documentation drafts), and a human developer reviewed, validated, tested, and approved each artefact before it was incorporated into the codebase or documentation set. No AI-generated output was shipped without explicit human verification.

The result of this approach was a significant reduction in time-to-working-prototype while maintaining full accountability and code quality standards. AI assistance was most valuable in accelerating boilerplate-heavy tasks (route scaffolding, schema DDL, test case generation) and least relied upon for decisions that required domain expertise or institutional knowledge — which were always made by the human developer.

---

## 2. Responsible AI Principles Applied

The following responsible AI principles guided the collaboration with IBM Bob throughout this project:

### Transparency
All AI-generated code and documentation were clearly identified in commit messages and internal notes. No AI-generated output was passed off as purely original human work. This report itself constitutes the transparency record for the project.

### Human-in-the-Loop (HITL)
Every architectural decision, security control, and data model choice was explicitly reviewed by the human developer before implementation. The AI served as an accelerant, not a decision-maker. The developer retained full authority over what was built and how.

### Accountability
The developer remains solely responsible for all code, configurations, and decisions shipped as part of this project. The use of AI assistance does not diminish or transfer accountability. Any bugs, vulnerabilities, or design flaws present in the system are the responsibility of the human developer to detect and correct.

### Fairness
The evaluation system was designed with fairness as a core requirement — specifically, the anonymisation model ensures that students can provide honest feedback without fear of identification or retaliation. The AI surfaced this design option, but the human developer confirmed it as a default requirement rather than an opt-in feature.

### Security
All security measures suggested by the AI (bcrypt password hashing, JWT authentication, rate limiting, Helmet headers, parameterised SQL) were independently verified by the human developer. Each library was checked for known CVEs using `npm audit`, and the integration approach was validated against OWASP recommendations before acceptance.

### Privacy
The anonymous evaluation model was a deliberate privacy design decision. Student evaluation responses, when submitted anonymously, are never linked to a student identifier in the database. The admin dashboard is designed to show only aggregated or anonymised views, preventing re-identification of individual students. This model was reviewed against data minimisation principles before implementation.

---

## 3. AI Assistance Log

The following table records each project phase, what the AI contributed, what decision the human developer made, and the outcome.

| # | Phase | AI Contribution | Human Decision Made | Outcome |
|---|---|---|---|---|
| 1 | **Requirements Analysis** | Generated initial role definitions (student, admin), a feature list covering evaluation submission, dashboard analytics, and course management, and a set of non-functional requirements (security, anonymisation, performance) | Reviewed the full feature list and trimmed scope: removed multi-institution support, email notifications, and PDF export as out-of-scope for v1.0 | Approved with modifications — leaner scope aligned to project timeline |
| 2 | **Database Schema** | Designed a full PostgreSQL relational schema including tables for `users`, `departments`, `courses`, `semesters`, `course_offerings`, `enrollments`, `evaluation_criteria`, `evaluations`, and `evaluation_ratings`, with correct foreign key constraints, NOT NULL constraints, and UNIQUE indexes | Validated normalisation (no redundant columns, correct junction tables); checked that `enrollments` correctly links students to offerings rather than courses directly; reviewed all indexes for query efficiency | Approved — additionally, human added a `weight DECIMAL` column to `evaluation_criteria` to support weighted average scoring, which AI had omitted |
| 3 | **Backend APIs** | Scaffolded all Express route handlers and middleware stack including JWT auth middleware, `isAdmin` guard, error handling middleware, and all 15 API endpoint implementations with `pg` parameterised queries | Reviewed every SQL query for injection safety; confirmed parameterised query usage throughout; added `express-rate-limit` middleware to auth routes (AI had applied rate limiting globally only); reviewed input validation completeness on POST bodies | Approved with security additions — rate limiting applied per-route on auth endpoints; comment field length validation added |
| 4 | **Frontend UI** | Generated HTML/CSS/JS for all four pages (login, register, student dashboard, admin dashboard), including fetch-based API integration, JWT storage in `localStorage`, form validation, star rating UI component, and admin charts using Chart.js | Reviewed accessibility: added `aria-label` attributes to rating inputs; tested form validation on edge cases (empty arrays, special characters in comment field); refined UX for evaluation submission confirmation state | Approved with UX refinements — added a confirmation modal before final submission and a clear "already submitted" state indicator |
| 5 | **Security Measures** | Suggested the complete security stack: `helmet` for HTTP headers, `bcryptjs` with 12 rounds, JWT with 24-hour expiry, `express-rate-limit` per endpoint, parameterised SQL queries, CORS configuration, and role-based access control via middleware | Verified each library version against `npm audit`; checked `helmet` default configuration against OWASP ASVS headers checklist; reviewed `bcrypt` round count against current hardware benchmarks; confirmed JWT claims (no sensitive data in payload) | All security measures approved — no CVEs found in selected library versions at time of integration |
| 6 | **Test Suite** | Wrote Jest + Supertest test cases covering happy paths and error paths for all route groups; generated database mock setup using `jest.mock()` for the `pg` pool; wrote coverage for auth, course, evaluation, and dashboard routes | Verified test coverage logic was correct (not just testing mocks returning mocks); added edge cases for duplicate evaluation submission, token tampering, and student-accessing-admin-routes scenarios; confirmed that test database isolation used `BEGIN`/`ROLLBACK` transactions | Approved with additions — 6 additional edge case tests added by human developer after AI draft |
| 7 | **Documentation** | Generated the full README, API documentation, and this AI Integration Report, including all endpoint examples with realistic JSON, the project directory tree, environment variable table, security measures list, and testing guide | Reviewed all documentation for accuracy against the actual implementation; corrected two endpoint paths that had drifted from the final route definitions; verified all example JSON matched the actual response shapes returned by the API | Approved — minor corrections to endpoint paths applied before finalisation |

---

## 4. Human-in-the-Loop Decision Points

The following six decisions required human judgment and domain expertise that the AI either could not provide or where the AI's initial suggestion was overridden:

**1. Anonymisation model: opt-in vs. default**
The AI initially suggested that anonymous submission be an opt-in feature, with named submission as the default (to allow easier academic record-keeping). The human developer overrode this, setting anonymous submission as the default (`is_anonymous: true`) to protect students from potential, even if unintentional, identification. This decision reflects institutional responsibility to create a psychologically safe feedback environment.

**2. User table architecture: unified vs. split tables**
The AI proposed splitting users into two separate tables — `students` and `admins` — with separate authentication flows, reasoning that the data profiles would diverge over time. The human developer decided to keep a single `users` table with a `role` column, judging that the complexity overhead of split tables was not justified for v1.0 and that schema simplicity reduces the surface area for bugs in the auth layer.

**3. Evaluation window: always-open vs. semester-scoped**
The AI generated an evaluation submission endpoint with no temporal restriction — students could submit evaluations at any time. The human developer added a check to enforce that evaluations can only be submitted during the active semester window (`semester.is_active = true`). This reflects the institutional norm that course feedback is collected at the end of a running semester, not retroactively.

**4. Rating scale: 1–10 vs. 1–5**
The AI initially designed the rating scale from 1 to 10, reasoning that a wider scale provides more granularity. The human developer, drawing on UX research from academic survey literature, changed this to 1–5. Research consistently shows that students answer more reliably and quickly on a 5-point scale in course evaluation contexts, and 5 discrete values are cognitively easier to distinguish than 10.

**5. Password policy: AI suggestion vs. NIST guidelines**
The AI suggested a minimum password length of 8 characters with complexity requirements (uppercase, number, special character). The human developer reviewed the current NIST SP 800-63B guidelines, which recommend prioritising length over complexity rules and avoiding mandatory special-character requirements (which lead to predictable substitution patterns). The implemented policy enforces an 8-character minimum without forced complexity, consistent with NIST guidance.

**6. Data retention: deletion vs. permanent storage**
The AI included a `DELETE /evaluations/:id` endpoint in the initial API scaffolding, allowing evaluations to be deleted. The human developer removed this endpoint entirely and established the policy that evaluation data is never deleted from the system — it is append-only. This decision preserves institutional data integrity, prevents accidental or deliberate erasure of feedback records, and aligns with audit and accreditation requirements at most universities. Any "removal" requirement in the future should be handled via a soft-delete flag, never a hard delete.

---

## 5. Limitations & Risks

The following limitations of AI assistance were identified during this project, along with the mitigations applied:

**Risk 1: Plausible but incorrect SQL edge cases**
The AI generated syntactically correct SQL that, in a small number of cases, produced logically incorrect results on edge cases (e.g., a `LEFT JOIN` that inflated evaluation counts for offerings with zero responses). The risk was not that the AI wrote dangerous SQL, but that it wrote subtly wrong SQL that could pass superficial review.
*Mitigation:* Every SQL query was manually traced with representative test data before acceptance. Integration tests with a real test database (not mocks) were added for all aggregation queries.

**Risk 2: AI-generated code may not reflect latest security patches**
The AI's training data has a knowledge cutoff, meaning it may recommend library versions that have known CVEs published after the cutoff date.
*Mitigation:* `npm audit` was run on the final `package.json` before the project was considered complete. All high-severity findings (there were none) would have required immediate remediation.

**Risk 3: AI cannot understand institutional and cultural context**
The AI has no knowledge of the specific university's academic culture, grading norms, faculty-student dynamics, or accreditation obligations. Decisions that depend on this context — such as the evaluation window policy, anonymisation defaults, and data retention rules — cannot be correctly made by AI alone.
*Mitigation:* All decisions with institutional implications were explicitly categorised as human-only decisions and handled accordingly, as documented in Section 4 above.

**Risk 4: Over-reliance and reduced developer familiarity**
When large amounts of code are generated rapidly by AI, there is a risk that the developer does not develop deep familiarity with all parts of the codebase, creating blind spots during future maintenance.
*Mitigation:* The developer performed a complete code walkthrough of all AI-generated files, line by line, before accepting any file. This was documented as a required step in the project's internal workflow.

---

## 6. Conclusion

The use of IBM Bob as an AI development assistant on this project delivered meaningful productivity gains, particularly in the acceleration of schema design, route scaffolding, and documentation drafting. Tasks that would typically occupy several days of development time were completed in significantly shorter cycles, allowing the human developer to focus energy on the higher-value activities of review, security verification, institutional design decisions, and testing rigour.

Crucially, the value of the AI assistance was realised specifically because of the rigorous Human-in-the-Loop framework applied throughout. The AI was a skilled collaborator that could generate high-quality first drafts across all project artefacts, but it was the human developer's judgment, domain expertise, and accountability that determined what was actually built and shipped.

Responsible AI development is not a checklist — it is a practice. It requires that developers remain engaged, critical, and ultimately responsible for every line of code that reaches a production system, regardless of who or what initially generated it. This project demonstrates that AI assistance and responsible development are not in conflict; rather, the former is most valuable when the latter is firmly in place.
