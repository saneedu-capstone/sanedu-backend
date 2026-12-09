import argon2 from 'argon2';
import { pool } from '../../config/database.js';
import { env } from '../../config/env.js';

async function seedConsultant(): Promise<void> {
  if (!env.consultantEmail || !env.consultantPassword) {
    throw new Error('CONSULTANT_EMAIL dan CONSULTANT_PASSWORD wajib diisi');
  }

  const passwordHash = await argon2.hash(env.consultantPassword);

  await pool.query(
    `INSERT INTO users (email, password_hash, role)
     VALUES ($1, $2, 'consultant')
     ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, role = EXCLUDED.role`,
    [env.consultantEmail.toLowerCase(), passwordHash],
  );

  await pool.end();
}

seedConsultant().catch((error: unknown) => {
  console.error('Consultant seed failed', error);
  process.exitCode = 1;
});
