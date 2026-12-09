export type ScoringDimension = { code: string; name: string; domain: 'talent' | 'interest' };
export type ScoringAnswer = { question_id: number; value: number };
export type ScoringQuestion = { id: number; number: number; category: string };
export type CategoryScore = { category: string; name: string; domain: 'talent' | 'interest'; raw_score: number; max_score: number; is_top: boolean };

export const dimensions: ScoringDimension[] = [
  { code: 'KIN', name: 'Kinestetik', domain: 'talent' },
  { code: 'EKS', name: 'Eksistensial', domain: 'talent' },
  { code: 'INTER', name: 'Interpersonal', domain: 'talent' },
  { code: 'INTRA', name: 'Intrapersonal', domain: 'talent' },
  { code: 'LOG', name: 'Logic Math', domain: 'talent' },
  { code: 'MUS', name: 'Musical', domain: 'talent' },
  { code: 'NAT', name: 'Naturalistik', domain: 'talent' },
  { code: 'VER', name: 'Verbal', domain: 'talent' },
  { code: 'SPA', name: 'Spasial', domain: 'talent' },
  { code: 'R', name: 'Realistic', domain: 'interest' },
  { code: 'I', name: 'Investigative', domain: 'interest' },
  { code: 'A', name: 'Artistic', domain: 'interest' },
  { code: 'S', name: 'Social', domain: 'interest' },
  { code: 'E', name: 'Enterprising', domain: 'interest' },
  { code: 'C', name: 'Conventional', domain: 'interest' },
];

export function calculateScores(answers: ScoringAnswer[], questions: ScoringQuestion[]): CategoryScore[] {
  const answerValues = new Map(answers.map((answer) => [answer.question_id, answer.value]));
  const scores = dimensions.map((dimension) => {
    const categoryQuestions = questions.filter((question) => question.category === dimension.code);
    const rawScore = categoryQuestions.reduce((sum, question) => sum + (answerValues.get(question.id) ?? 0), 0);
    const maxPerQuestion = dimension.domain === 'talent' ? 5 : 1;

    return {
      category: dimension.code,
      name: dimension.name,
      domain: dimension.domain,
      raw_score: rawScore,
      max_score: categoryQuestions.length * maxPerQuestion,
      is_top: false,
    };
  });

  for (const domain of ['talent', 'interest'] as const) {
    const domainScores = scores.filter((score) => score.domain === domain);
    const highest = Math.max(...domainScores.map((score) => score.raw_score));

    if (highest > 0) {
      for (const score of domainScores) {
        score.is_top = score.raw_score === highest;
      }
    }
  }

  return scores;
}
