-- ============================================================
-- SEED DATA for University Course Evaluation System
-- ============================================================

-- ── Departments ──────────────────────────────────────────────
INSERT INTO departments (id, name, code) VALUES
  ('a1000000-0000-0000-0000-000000000001', 'Computer Science',       'CS'),
  ('a1000000-0000-0000-0000-000000000002', 'Business Administration', 'BA'),
  ('a1000000-0000-0000-0000-000000000003', 'Engineering',             'ENG');

-- ── Users ────────────────────────────────────────────────────
-- Admin
INSERT INTO users (id, full_name, email, password_hash, role, department_id, student_id) VALUES
  (
    'b1000000-0000-0000-0000-000000000001',
    'Alice Admin',
    'admin@university.edu',
    'HASHED_PASSWORD',
    'admin',
    NULL,
    NULL
  );

-- Students
INSERT INTO users (id, full_name, email, password_hash, role, department_id, student_id) VALUES
  (
    'b1000000-0000-0000-0000-000000000002',
    'Bob Smith',
    'bob.smith@university.edu',
    'HASHED_PASSWORD',
    'student',
    'a1000000-0000-0000-0000-000000000001',
    'STU-001'
  ),
  (
    'b1000000-0000-0000-0000-000000000003',
    'Carol Jones',
    'carol.jones@university.edu',
    'HASHED_PASSWORD',
    'student',
    'a1000000-0000-0000-0000-000000000002',
    'STU-002'
  ),
  (
    'b1000000-0000-0000-0000-000000000004',
    'David Lee',
    'david.lee@university.edu',
    'HASHED_PASSWORD',
    'student',
    'a1000000-0000-0000-0000-000000000003',
    'STU-003'
  );

-- ── Semesters ────────────────────────────────────────────────
INSERT INTO semesters (id, name, year, season, start_date, end_date, is_active) VALUES
  (
    'c1000000-0000-0000-0000-000000000001',
    'Fall 2024',
    2024,
    'Fall',
    '2024-09-02',
    '2024-12-20',
    FALSE
  ),
  (
    'c1000000-0000-0000-0000-000000000002',
    'Spring 2025',
    2025,
    'Spring',
    '2025-01-13',
    '2025-05-09',
    TRUE
  );

-- ── Courses ──────────────────────────────────────────────────
INSERT INTO courses (id, name, code, description, credit_hours, department_id) VALUES
  (
    'd1000000-0000-0000-0000-000000000001',
    'Introduction to Programming',
    'CS101',
    'Fundamentals of programming using Python. Variables, control flow, functions, and basic data structures.',
    3,
    'a1000000-0000-0000-0000-000000000001'
  ),
  (
    'd1000000-0000-0000-0000-000000000002',
    'Data Structures and Algorithms',
    'CS201',
    'Linked lists, trees, graphs, sorting and searching algorithms, and complexity analysis.',
    3,
    'a1000000-0000-0000-0000-000000000001'
  ),
  (
    'd1000000-0000-0000-0000-000000000003',
    'Principles of Management',
    'BA101',
    'Introduction to organizational behaviour, planning, leading, and controlling in business environments.',
    3,
    'a1000000-0000-0000-0000-000000000002'
  ),
  (
    'd1000000-0000-0000-0000-000000000004',
    'Statics and Dynamics',
    'ENG201',
    'Newtonian mechanics applied to static structures and dynamic systems. Force analysis and free-body diagrams.',
    4,
    'a1000000-0000-0000-0000-000000000003'
  );

-- ── Evaluation Criteria ──────────────────────────────────────
INSERT INTO evaluation_criteria (id, category, question, weight, is_active) VALUES
  (
    'e1000000-0000-0000-0000-000000000001',
    'Teaching Quality',
    'The instructor explained concepts clearly and at an appropriate pace.',
    1.5,
    TRUE
  ),
  (
    'e1000000-0000-0000-0000-000000000002',
    'Teaching Quality',
    'The instructor was available and responsive to student questions.',
    1.0,
    TRUE
  ),
  (
    'e1000000-0000-0000-0000-000000000003',
    'Course Content',
    'The course materials (slides, readings, assignments) were relevant and well-organised.',
    1.0,
    TRUE
  ),
  (
    'e1000000-0000-0000-0000-000000000004',
    'Course Content',
    'The course workload was appropriate for the number of credit hours.',
    1.0,
    TRUE
  ),
  (
    'e1000000-0000-0000-0000-000000000005',
    'Assessment',
    'The assessment methods (exams, projects) fairly reflected the course learning outcomes.',
    1.5,
    TRUE
  );

-- ── Course Offerings ─────────────────────────────────────────
-- Fall 2024
INSERT INTO course_offerings (id, course_id, semester_id, instructor_name, section, max_students) VALUES
  (
    'f1000000-0000-0000-0000-000000000001',
    'd1000000-0000-0000-0000-000000000001',
    'c1000000-0000-0000-0000-000000000001',
    'Dr. Emily Carter',
    'A',
    35
  ),
  (
    'f1000000-0000-0000-0000-000000000002',
    'd1000000-0000-0000-0000-000000000003',
    'c1000000-0000-0000-0000-000000000001',
    'Prof. James Wright',
    'A',
    40
  );

-- Spring 2025
INSERT INTO course_offerings (id, course_id, semester_id, instructor_name, section, max_students) VALUES
  (
    'f1000000-0000-0000-0000-000000000003',
    'd1000000-0000-0000-0000-000000000002',
    'c1000000-0000-0000-0000-000000000002',
    'Dr. Emily Carter',
    'A',
    30
  ),
  (
    'f1000000-0000-0000-0000-000000000004',
    'd1000000-0000-0000-0000-000000000004',
    'c1000000-0000-0000-0000-000000000002',
    'Prof. Sarah Mitchell',
    'B',
    25
  );

-- ── Enrollments ──────────────────────────────────────────────
-- Bob enrolled in CS101 Fall 2024 and CS201 Spring 2025
INSERT INTO enrollments (student_id, offering_id) VALUES
  ('b1000000-0000-0000-0000-000000000002', 'f1000000-0000-0000-0000-000000000001'),
  ('b1000000-0000-0000-0000-000000000002', 'f1000000-0000-0000-0000-000000000003');

-- Carol enrolled in BA101 Fall 2024 and ENG201 Spring 2025
INSERT INTO enrollments (student_id, offering_id) VALUES
  ('b1000000-0000-0000-0000-000000000003', 'f1000000-0000-0000-0000-000000000002'),
  ('b1000000-0000-0000-0000-000000000003', 'f1000000-0000-0000-0000-000000000004');

-- David enrolled in CS101 Fall 2024 and ENG201 Spring 2025
INSERT INTO enrollments (student_id, offering_id) VALUES
  ('b1000000-0000-0000-0000-000000000004', 'f1000000-0000-0000-0000-000000000001'),
  ('b1000000-0000-0000-0000-000000000004', 'f1000000-0000-0000-0000-000000000004');

-- ── Sample Evaluations (Fall 2024 — semester no longer active) ──
-- Bob evaluates CS101 Fall 2024
INSERT INTO evaluations (id, student_id, offering_id, is_anonymous, overall_comment) VALUES
  (
    'g1000000-0000-0000-0000-000000000001',
    'b1000000-0000-0000-0000-000000000002',
    'f1000000-0000-0000-0000-000000000001',
    TRUE,
    'Really enjoyed the course. Dr. Carter explains things very clearly.'
  );

INSERT INTO evaluation_ratings (evaluation_id, criterion_id, rating, comment) VALUES
  ('g1000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000001', 5, 'Best lecturer I have had.'),
  ('g1000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000002', 4, 'Responsive via email within 24 hours.'),
  ('g1000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000003', 5, NULL),
  ('g1000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000004', 4, 'Assignments were reasonable.'),
  ('g1000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000005', 5, 'Exams were fair and well-structured.');

-- David evaluates CS101 Fall 2024
INSERT INTO evaluations (id, student_id, offering_id, is_anonymous, overall_comment) VALUES
  (
    'g1000000-0000-0000-0000-000000000002',
    'b1000000-0000-0000-0000-000000000004',
    'f1000000-0000-0000-0000-000000000001',
    TRUE,
    'Good course overall, some topics moved a bit fast.'
  );

INSERT INTO evaluation_ratings (evaluation_id, criterion_id, rating, comment) VALUES
  ('g1000000-0000-0000-0000-000000000002', 'e1000000-0000-0000-0000-000000000001', 4, NULL),
  ('g1000000-0000-0000-0000-000000000002', 'e1000000-0000-0000-0000-000000000002', 4, 'Office hours were helpful.'),
  ('g1000000-0000-0000-0000-000000000002', 'e1000000-0000-0000-0000-000000000003', 3, 'Some slides lacked detail.'),
  ('g1000000-0000-0000-0000-000000000002', 'e1000000-0000-0000-0000-000000000004', 3, 'Felt slightly overloaded mid-semester.'),
  ('g1000000-0000-0000-0000-000000000002', 'e1000000-0000-0000-0000-000000000005', 4, NULL);

-- Carol evaluates BA101 Fall 2024
INSERT INTO evaluations (id, student_id, offering_id, is_anonymous, overall_comment) VALUES
  (
    'g1000000-0000-0000-0000-000000000003',
    'b1000000-0000-0000-0000-000000000003',
    'f1000000-0000-0000-0000-000000000002',
    FALSE,
    'Prof. Wright brought real-world examples into every lecture.'
  );

INSERT INTO evaluation_ratings (evaluation_id, criterion_id, rating, comment) VALUES
  ('g1000000-0000-0000-0000-000000000003', 'e1000000-0000-0000-0000-000000000001', 5, 'Excellent communicator.'),
  ('g1000000-0000-0000-0000-000000000003', 'e1000000-0000-0000-0000-000000000002', 5, NULL),
  ('g1000000-0000-0000-0000-000000000003', 'e1000000-0000-0000-0000-000000000003', 4, 'Case studies were very relevant.'),
  ('g1000000-0000-0000-0000-000000000003', 'e1000000-0000-0000-0000-000000000004', 4, NULL),
  ('g1000000-0000-0000-0000-000000000003', 'e1000000-0000-0000-0000-000000000005', 5, 'Group project was a great assessment method.');
