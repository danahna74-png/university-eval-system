/**
 * auth.test.js
 *
 * Integration-style tests for the /api/v1/auth routes using Jest + supertest.
 * The database is fully mocked so no running Postgres instance is needed.
 */

const request = require('supertest');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// ── Mock the database module before importing the app ─────────────────────────
jest.mock('../config/db', () => ({
  query: jest.fn(),
  getClient: jest.fn(),
  pool: { on: jest.fn(), end: jest.fn() },
}));

const { query: mockQuery } = require('../config/db');

// Set env vars before app is loaded
process.env.JWT_SECRET = 'test_secret_key_for_jest';
process.env.JWT_EXPIRES_IN = '1h';
process.env.NODE_ENV = 'test';

const app = require('../server');

// ── Shared fixtures ──────────────────────────────────────────────────────────

const HASHED_PASSWORD = bcrypt.hashSync('Password123!', 10);

const EXISTING_USER = {
  id: 'aaaaaaaa-0000-0000-0000-000000000001',
  full_name: 'Alice Existing',
  email: 'alice@university.edu',
  password_hash: HASHED_PASSWORD,
  role: 'student',
  department_id: null,
  is_active: true,
};

// ── POST /api/v1/auth/register ────────────────────────────────────────────────

describe('POST /api/v1/auth/register', () => {
  beforeEach(() => jest.clearAllMocks());

  it('should register a new user and return a JWT + user object', async () => {
    // First call: check for duplicate → 0 rows
    mockQuery.mockResolvedValueOnce({ rowCount: 0, rows: [] });
    // Second call: INSERT → new user row
    mockQuery.mockResolvedValueOnce({
      rowCount: 1,
      rows: [
        {
          id: 'bbbbbbbb-0000-0000-0000-000000000001',
          full_name: 'Bob New',
          email: 'bob.new@university.edu',
          role: 'student',
          department_id: null,
          student_id: null,
          created_at: new Date().toISOString(),
        },
      ],
    });

    const res = await request(app).post('/api/v1/auth/register').send({
      full_name: 'Bob New',
      email: 'bob.new@university.edu',
      password: 'Password123!',
    });

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('token');
    expect(res.body).toHaveProperty('user');
    expect(res.body.user.email).toBe('bob.new@university.edu');

    const decoded = jwt.verify(res.body.token, process.env.JWT_SECRET);
    expect(decoded).toHaveProperty('id');
    expect(decoded).toHaveProperty('role', 'student');
  });

  it('should return 409 when the email is already registered', async () => {
    // Simulate duplicate: 1 row found
    mockQuery.mockResolvedValueOnce({ rowCount: 1, rows: [{ id: EXISTING_USER.id }] });

    const res = await request(app).post('/api/v1/auth/register').send({
      full_name: 'Alice Existing',
      email: 'alice@university.edu',
      password: 'Password123!',
    });

    expect(res.status).toBe(409);
    expect(res.body).toHaveProperty('error');
    expect(res.body.error).toMatch(/already exists/i);
  });

  it('should return 400 when required fields are missing', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      email: 'incomplete@university.edu',
      // no password, no full_name
    });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('errors');
    expect(Array.isArray(res.body.errors)).toBe(true);
  });

  it('should return 400 when password is too short', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      full_name: 'Short Pass',
      email: 'short@university.edu',
      password: 'abc',
    });

    expect(res.status).toBe(400);
    expect(res.body.errors[0].msg).toMatch(/at least 8 characters/i);
  });

  it('should return 400 for an invalid email format', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      full_name: 'Bad Email',
      email: 'not-an-email',
      password: 'Password123!',
    });

    expect(res.status).toBe(400);
    expect(res.body.errors[0].msg).toMatch(/valid email/i);
  });
});

// ── POST /api/v1/auth/login ───────────────────────────────────────────────────

describe('POST /api/v1/auth/login', () => {
  beforeEach(() => jest.clearAllMocks());

  it('should return a JWT and user info on successful login', async () => {
    mockQuery.mockResolvedValueOnce({ rowCount: 1, rows: [EXISTING_USER] });

    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'alice@university.edu',
      password: 'Password123!',
    });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('token');
    expect(res.body.user.email).toBe('alice@university.edu');

    const decoded = jwt.verify(res.body.token, process.env.JWT_SECRET);
    expect(decoded.id).toBe(EXISTING_USER.id);
    expect(decoded.role).toBe('student');
    expect(decoded.email).toBe(EXISTING_USER.email);
  });

  it('should return 401 with wrong password', async () => {
    mockQuery.mockResolvedValueOnce({ rowCount: 1, rows: [EXISTING_USER] });

    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'alice@university.edu',
      password: 'WrongPassword!',
    });

    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/invalid email or password/i);
  });

  it('should return 401 when user is not found', async () => {
    mockQuery.mockResolvedValueOnce({ rowCount: 0, rows: [] });

    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'nobody@university.edu',
      password: 'Password123!',
    });

    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/invalid email or password/i);
  });

  it('should return 403 when account is deactivated', async () => {
    mockQuery.mockResolvedValueOnce({
      rowCount: 1,
      rows: [{ ...EXISTING_USER, is_active: false }],
    });

    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'alice@university.edu',
      password: 'Password123!',
    });

    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/deactivated/i);
  });

  it('should return 400 when email is missing', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({
      password: 'Password123!',
    });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('errors');
  });
});

// ── GET /api/v1/auth/me ───────────────────────────────────────────────────────

describe('GET /api/v1/auth/me', () => {
  beforeEach(() => jest.clearAllMocks());

  function makeToken(payload = {}) {
    return jwt.sign(
      { id: EXISTING_USER.id, email: EXISTING_USER.email, role: EXISTING_USER.role, ...payload },
      process.env.JWT_SECRET,
      { expiresIn: '1h' },
    );
  }

  it('should return the current user when a valid token is provided', async () => {
    mockQuery.mockResolvedValueOnce({
      rowCount: 1,
      rows: [
        {
          id: EXISTING_USER.id,
          full_name: EXISTING_USER.full_name,
          email: EXISTING_USER.email,
          role: EXISTING_USER.role,
          student_id: null,
          is_active: true,
          created_at: new Date().toISOString(),
          department_name: 'Computer Science',
        },
      ],
    });

    const token = makeToken();
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(EXISTING_USER.email);
    expect(res.body.user).not.toHaveProperty('password_hash');
  });

  it('should return 401 when no token is provided', async () => {
    const res = await request(app).get('/api/v1/auth/me');

    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/no token/i);
  });

  it('should return 401 when the token is invalid', async () => {
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer this.is.not.valid');

    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/invalid token/i);
  });

  it('should return 401 when the token is signed with the wrong secret', async () => {
    const badToken = jwt.sign({ id: EXISTING_USER.id, role: 'student' }, 'wrong_secret', {
      expiresIn: '1h',
    });

    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${badToken}`);

    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/invalid token/i);
  });

  it('should return 404 when the user no longer exists in the database', async () => {
    mockQuery.mockResolvedValueOnce({ rowCount: 0, rows: [] });

    const token = makeToken();
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(404);
    expect(res.body.error).toMatch(/user not found/i);
  });
});
