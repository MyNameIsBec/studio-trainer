import fs from 'node:fs';
import path from 'node:path';
import Fastify, { type FastifyInstance } from 'fastify';
import fastifyStatic from '@fastify/static';
import type { Config } from './config.ts';
import { registerPlanRoutes } from './routes/plan.ts';
import { registerPromemoriaRoutes } from './routes/promemoria.ts';
import { registerProgressRoutes } from './routes/progress.ts';
import { registerStudyRoutes } from './routes/study.ts';
import { registerSimulationRoutes } from './routes/simulation.ts';
import { registerTheoryRoutes } from './routes/theory.ts';
import { registerExerciseRoutes } from './exercises/routes.ts';
import type { CodeExerciseModule } from './exercises/types.ts';
import type { Executor } from './runner/executor.ts';
import type { ProgressStore } from './store/db.ts';
import { createLessons } from './study/lessons.ts';
import type { TheoryBank } from './theory/bank.ts';

export interface AppDeps {
  config: Config;
  store: ProgressStore;
  executor?: Executor;
  modules?: CodeExerciseModule[];
  bank?: TheoryBank;
}

export function buildApp(deps: AppDeps): FastifyInstance {
  const { config, store } = deps;
  const app = Fastify({ logger: false });

  app.get('/api/health', async () => ({ ok: true }));

  registerPromemoriaRoutes(app, path.join(config.contentDir, 'promemoria'));
  const modules = deps.modules ?? [];
  const lessons = deps.bank && createLessons({
    vaultDir: config.vaultDir, bank: deps.bank, store, exercises: () => modules.flatMap((m) => m.list()),
  });
  registerProgressRoutes(app, { store, bank: deps.bank, modules, lessons });
  registerExerciseRoutes(app, modules, store, lessons?.links);
  if (deps.bank) registerTheoryRoutes(app, { bank: deps.bank, store });
  if (lessons) registerStudyRoutes(app, lessons);
  if (deps.bank) registerSimulationRoutes(app, { modules: modules, bank: deps.bank, store });

  if (deps.bank) registerPlanRoutes(app, { modules, bank: deps.bank, store, lessons });

  const indexHtml = path.join(config.webDist, 'index.html');
  if (fs.existsSync(indexHtml)) {
    app.register(fastifyStatic, { root: config.webDist });
    app.setNotFoundHandler((req, reply) => {
      if (req.method === 'GET' && !req.url.startsWith('/api')) return reply.type('text/html').sendFile('index.html');
      return reply.code(404).send({ error: 'non trovato' });
    });
  }
  return app;
}
