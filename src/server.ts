import { app } from './app.js';
import { env } from './config/env.js';

app.listen(env.port, () => console.log(`API berjalan di port ${env.port}`));
