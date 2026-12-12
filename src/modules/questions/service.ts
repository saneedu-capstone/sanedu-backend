import { pool } from '../../config/database.js';
import { AppError } from '../../types/app-error.js';
import type { CreateQuestionInput, UpdateQuestionInput } from './schema.js';

type QuestionRow = {
  id: number;
  number: number;
  category: string;
  statement: string;
};

function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === '23505';
}

function isForeignKeyViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === '23503';
}

export async function listQuestions() {
  const result = await pool.query<QuestionRow>('SELECT id, number, category, statement FROM questions ORDER BY number ASC');
  return { data: result.rows };
}

export async function getQuestionById(id: number) {
  const result = await pool.query<QuestionRow>('SELECT id, number, category, statement FROM questions WHERE id = $1', [id]);

  if (!result.rows[0]) {
    throw new AppError(404, 'QUESTION_NOT_FOUND', 'Soal tidak ditemukan.');
  }

  return result.rows[0];
}

export async function createQuestion(input: CreateQuestionInput) {
  try {
    const result = await pool.query<QuestionRow>(
      'INSERT INTO questions (number, category, statement) VALUES ($1, $2, $3) RETURNING id, number, category, statement',
      [input.number, input.category, input.statement],
    );
    return result.rows[0];
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(409, 'QUESTION_NUMBER_EXISTS', 'Nomor soal sudah digunakan.');
    }

    throw error;
  }
}

export async function updateQuestion(id: number, input: UpdateQuestionInput) {
  await getQuestionById(id);
  const updates: string[] = [];
  const params: unknown[] = [];

  for (const field of ['number', 'category', 'statement'] as const) {
    if (input[field] !== undefined) {
      params.push(input[field]);
      updates.push(`${field} = $${params.length}`);
    }
  }

  params.push(id);

  try {
    const result = await pool.query<QuestionRow>(
      `UPDATE questions SET ${updates.join(', ')} WHERE id = $${params.length} RETURNING id, number, category, statement`,
      params,
    );
    return result.rows[0]!;
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(409, 'QUESTION_NUMBER_EXISTS', 'Nomor soal sudah digunakan.');
    }

    throw error;
  }
}

export async function deleteQuestion(id: number) {
  await getQuestionById(id);

  try {
    await pool.query('DELETE FROM questions WHERE id = $1', [id]);
    return { deleted: true, id };
  } catch (error) {
    if (isForeignKeyViolation(error)) {
      throw new AppError(409, 'QUESTION_IN_USE', 'Soal sudah memiliki jawaban dan tidak dapat dihapus.');
    }

    throw error;
  }
}
