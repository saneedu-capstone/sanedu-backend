import { describe, expect, it } from 'vitest';
import { calculateScores } from '../services/scoring.js';

const questions = [
  { id: 1, number: 1, category: 'KIN' },
  { id: 2, number: 2, category: 'EKS' },
  { id: 3, number: 3, category: 'R' },
  { id: 4, number: 4, category: 'I' },
];

describe('calculateScores', () => {
  it('sums scores and marks ties per domain', () => {
    const scores = calculateScores([{ question_id: 1, value: 5 }, { question_id: 2, value: 5 }, { question_id: 3, value: 1 }, { question_id: 4, value: 1 }], questions);

    expect(scores.find((score) => score.category === 'KIN')).toMatchObject({ raw_score: 5, max_score: 5, is_top: true });
    expect(scores.find((score) => score.category === 'EKS')).toMatchObject({ raw_score: 5, max_score: 5, is_top: true });
    expect(scores.find((score) => score.category === 'R')).toMatchObject({ raw_score: 1, max_score: 1, is_top: true });
    expect(scores.find((score) => score.category === 'I')).toMatchObject({ raw_score: 1, max_score: 1, is_top: true });
  });

  it('does not mark zero-score dimensions as top', () => {
    const scores = calculateScores([{ question_id: 1, value: 0 }, { question_id: 2, value: 0 }, { question_id: 3, value: 0 }, { question_id: 4, value: 0 }], questions);

    expect(scores.every((score) => !score.is_top)).toBe(true);
  });
});
