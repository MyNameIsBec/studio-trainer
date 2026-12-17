import { buildApp } from './app.ts';
import { loadConfig } from './config.ts';

const config = loadConfig(process.env);
const app = buildApp({ config });
await app.listen({ host: config.host, port: config.port });
console.log(`SO Trainer: http://localhost:${config.port}`);
