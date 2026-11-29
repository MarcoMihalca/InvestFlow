import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import db from './db.js';

const JWT_SECRET = process.env.JWT_SECRET || 'licenta-1-portfolio-super-secret-key-2026';
const COOKIE_NAME = 'licenta1_token';
const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, name: user.name },
    JWT_SECRET,
    { expiresIn: TOKEN_TTL_SECONDS }
  );
}

export function setAuthCookie(res, token) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === 'true',
    maxAge: TOKEN_TTL_SECONDS * 1000,
    path: '/',
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME, { path: '/' });
}

export function requireAuth(req, res, next) {
  const token =
    req.cookies?.[COOKIE_NAME] ||
    (req.headers.authorization?.startsWith('Bearer ')
      ? req.headers.authorization.slice(7)
      : null);

  if (!token) {
    return res.status(401).json({ error: 'Autentificare necesară.' });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = db
      .prepare('SELECT id, name, email, created_at FROM users WHERE id = ?')
      .get(payload.id);

    if (!user) {
      clearAuthCookie(res);
      return res.status(401).json({ error: 'Sesiune invalidă.' });
    }

    req.user = user;
    next();
  } catch {
    clearAuthCookie(res);
    return res.status(401).json({ error: 'Sesiune expirată sau invalidă.' });
  }
}

export const authRouter = express.Router();

authRouter.post('/register', async (req, res) => {
  try {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (name.length < 2) {
      return res.status(400).json({ error: 'Numele trebuie să aibă minim 2 caractere.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Adresa de email nu este validă.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Parola trebuie să aibă minim 6 caractere.' });
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      return res.status(409).json({ error: 'Există deja un cont cu acest email.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const result = db
      .prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
      .run(name, email, passwordHash);

    const userId = result.lastInsertRowid;

    // Create default portfolio for the new user
    db.prepare(
      'INSERT INTO portfolios (user_id, name, currency, description) VALUES (?, ?, ?, ?)'
    ).run(
      userId,
      'Portofoliu Principal',
      'USD',
      'Portofoliul meu principal de investiții'
    );

    const user = db
      .prepare('SELECT id, name, email, created_at FROM users WHERE id = ?')
      .get(userId);

    const token = signToken(user);
    setAuthCookie(res, token);

    return res.status(201).json({ user });
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).json({ error: 'Eroare la crearea contului.' });
  }
});

authRouter.post('/login', async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Email-ul și parola sunt obligatorii.' });
    }

    const row = db
      .prepare('SELECT id, name, email, password_hash, created_at FROM users WHERE email = ?')
      .get(email);

    if (!row) {
      return res.status(401).json({ error: 'Email sau parolă incorectă.' });
    }

    const valid = await bcrypt.compare(password, row.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Email sau parolă incorectă.' });
    }

    const user = {
      id: row.id,
      name: row.name,
      email: row.email,
      created_at: row.created_at,
    };

    const token = signToken(user);
    setAuthCookie(res, token);

    return res.json({ user });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Eroare la autentificare.' });
  }
});

authRouter.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  return res.json({ ok: true });
});

authRouter.get('/me', requireAuth, (req, res) => {
  return res.json({ user: req.user });
});
