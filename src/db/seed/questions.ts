import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from '../../config/database.js';

const talentCategories = ['KIN', 'EKS', 'INTER', 'INTRA', 'LOG', 'MUS', 'NAT', 'VER', 'SPA'];
const interestCategories = new Set(['R', 'I', 'A', 'S', 'E', 'C']);
const projectDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

type Question = { number: number; category: string; statement: string };

function parseQuestions(source: string): Question[] {
  const questions: Question[] = [];
  const lines = source.split('\n');
  let category: string | undefined;
  let current: Question | undefined;

  for (const rawLine of lines) {
    const line = rawLine.trim().replace(/\u00a0/g, ' ');
    const categoryMatch = line.match(/^No\.\s*\\?\|\s*Pernyataan\s+\(([RIASEC])\)$/);

    if (categoryMatch) {
      category = categoryMatch[1];
      continue;
    }

    const questionMatch = line.match(/^(\d+)\.?\s*\\?\|\s*(.+)$/);

    if (questionMatch) {
      const number = Number(questionMatch[1]);
      const questionCategory = number <= 27 ? talentCategories[(number - 1) % 9] : category;

      if (!questionCategory || (number > 27 && !interestCategories.has(questionCategory))) {
        throw new Error(`Kategori ambigu pada butir ${number}`);
      }

      current = { number, category: questionCategory, statement: questionMatch[2] };
      questions.push(current);
      continue;
    }

    if (current && line && !line.startsWith('[') && !line.startsWith('No.') && !line.startsWith('TES ')) {
      current.statement = `${current.statement} ${line}`;
    }
  }

  const uniqueNumbers = new Set(questions.map((question) => question.number));

  if (questions.length !== 237 || uniqueNumbers.size !== 237 || questions.some((question, index) => question.number !== index + 1)) {
    throw new Error(`Jumlah atau urutan soal tidak valid: ${questions.length}`);
  }

  return questions;
}

async function seedQuestions(): Promise<void> {
  const source = await readFile(path.join(projectDirectory, 'TES MINAT BAKAT.md'), 'utf8');
  const questions = parseQuestions(source);
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    for (const question of questions) {
      await client.query(
        `INSERT INTO questions (number, category, statement)
         VALUES ($1, $2, $3)
         ON CONFLICT (number) DO UPDATE SET category = EXCLUDED.category, statement = EXCLUDED.statement`,
        [question.number, question.category, question.statement],
      );
    }

    await client.query('COMMIT');
    console.log(JSON.stringify(questions.reduce<Record<string, number>>((counts, question) => ({ ...counts, [question.category]: (counts[question.category] ?? 0) + 1 }), {})));
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

seedQuestions().catch((error: unknown) => {
  console.error('Question seed failed', error);
  process.exitCode = 1;
});
