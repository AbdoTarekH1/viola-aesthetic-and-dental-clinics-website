import { app } from './app.js';
import { env } from './env.js';

app.listen(env.PORT, () => {
  console.log(`Viola Clinics running on http://localhost:${env.PORT} (${env.NODE_ENV})`);
});
