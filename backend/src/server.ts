import { createApp } from './app';
import { env } from './config/env';

const app = createApp();

app.listen(env.PORT, () => {
  console.log(`BankSmart LMS Backend running on http://localhost:${env.PORT}`);
  console.log(`API Health: http://localhost:${env.PORT}/api/health`);
  console.log(`AI Mode: ${env.AI_PROVIDER === 'openai' && env.OPENAI_API_KEY ? 'OpenAI Live' : 'Grounded Demo Mode'}`);
});
