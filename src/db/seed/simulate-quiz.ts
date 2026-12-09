import { pool } from '../../config/database.js';
import { register } from '../../modules/auth/service.js';
import { createSession, listQuestions, saveAnswers, submitSession } from '../../modules/sessions/service.js';

async function main() {
  const email = `simulasi.${Date.now()}@example.com`;
  const password = 'password123';

  const registered = await register({
    full_name: 'Simulasi Student',
    email,
    password,
  });

  const userId = registered.user.user_id;
  const session = await createSession(userId);
  const questions = await listQuestions();

  if (!questions.questions.length) {
    throw new Error('Tidak ada pertanyaan di database. Jalankan npm run seed:questions terlebih dahulu.');
  }

  const answers = questions.questions.map((question, index) => ({
    question_id: question.id,
    value: question.answer_type === 'binary' ? index % 2 : (index % 5) + 1,
  }));

  await saveAnswers(session.session_id, userId, { answers });
  const submitted = await submitSession(session.session_id, userId);

  console.log(
    JSON.stringify(
      {
        email,
        password,
        user_id: userId,
        participant_code: registered.participant.participant_code,
        session_id: session.session_id,
        total_answered: answers.length,
        submitted,
      },
      null,
      2,
    ),
  );
}

main()
  .then(() => {
    process.exit(0);
  })
  .catch(async (error) => {
    console.error(error);
    await pool.end();
    process.exit(1);
  });
