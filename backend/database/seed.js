import '../config/env.js';
import bcrypt from 'bcryptjs';
import { pool } from '../config/db.js';

const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

if (!ADMIN_NAME || !ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12) {
  console.error('Set ADMIN_NAME, ADMIN_EMAIL, and an ADMIN_PASSWORD of at least 12 characters in backend/.env.');
  process.exitCode = 1;
} else {
  try {
    const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
    const result = await pool.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, LOWER($2), $3, 'admin')
       ON CONFLICT (email) DO NOTHING
       RETURNING id`,
      [ADMIN_NAME.trim(), ADMIN_EMAIL.trim(), passwordHash],
    );
    if (result.rowCount) console.log(`Admin account created for ${ADMIN_EMAIL}.`);
    else console.log('That email already exists; no account was changed.');
  } catch (error) {
    console.error('Admin seed failed:', error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
