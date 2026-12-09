import { app } from './app.js';
import { env } from './config/env.js';
import { recoverInterruptedRecommendations } from './services/aiQueue.js';

await recoverInterruptedRecommendations();
app.listen(env.port, () => console.log(`API berjalan di port ${env.port}`));
