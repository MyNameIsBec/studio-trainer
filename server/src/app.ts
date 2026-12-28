import fs from 'node:fs';
import path from 'node:path';
import Fastify, { type FastifyInstance } from 'fastify';
import fastifyStatic from '@fastify/static';
import { apiPrefix, SUBJECTS } from '@so/shared';
import { registerCalcRoutes } from './calc/routes.ts';
import { registerRExamRoutes } from './exams/routes.ts';
import type { RModule } from './r/module.ts';
import { registerRRunRoute } from './r/routes.ts';
import type { Config } from './config.ts';
import { registerOralRoutes } from './oral/routes.ts';
import { registerNoteRoute } from './routes/note.ts';
import { registerPlanRoutes } from './routes/plan.ts';
import { registerPromemoriaRoutes } from './routes/promemoria.ts';
import { registerProgressRoutes } from './routes/progress.ts';
import { registerStudyRoutes } from './routes/study.ts';
import { registerSimulationRoutes } from './routes/simulation.ts';
import { registerTodayRoutes } from './routes/today.ts';
import { registerTheoryRoutes } from './routes/theory.ts';
import { registerExerciseRoutes } from './exercises/routes.ts';
import type { CodeExerciseModule } from './exercises/types.ts';
import type { Executor } from './runner/executor.ts';
import type { ProgressStore } from './store/db.ts';
import { isUnavailable, subjectLessons, subjectOverview, unavailableOverview, type SubjectContext, type UnavailableSubject } from './subjects/context.ts';
import type { TheoryBank } from './theory/bank.ts';

/** `store`, `modules` e `bank` sono di Sistemi Operativi; `subjects` sono le altre materie. */
export interface AppDeps {
  config: Config;
  store: ProgressStore;
  executor?: Executor;
  modules?: CodeExerciseModule[];
  bank?: TheoryBank;
  subjects?: (SubjectContext | UnavailableSubject)[];
}

/** Le rotte che ogni materia ha, sotto il suo prefisso. */
function mountSubject(app: FastifyInstance, { profile, store, bank, modules, calc, oral, lessons, exerciseProblems }: Omit<SubjectContext, 'bank'> & { bank?: TheoryBank }): void {
  const base = apiPrefix(profile);
  registerProgressRoutes(app, { store, bank, modules, calc, lessons, oral, subject: profile });
  registerExerciseRoutes(app, modules, store, lessons?.links, base, exerciseProblems?.[0]);
  if (bank) registerTheoryRoutes(app, { bank, store, subject: profile });
  if (lessons) registerStudyRoutes(app, lessons, base);
  if (calc) registerCalcRoutes(app, { module: calc, store, prefix: base });
  if (oral) registerOralRoutes(app, { oral, store, bank, calc, lessons, subject: profile });
  // «Esegui», solo dove si studia con R: mai in Sistemi Operativi.
  const r = modules?.find((m): m is RModule => m.kind === 'r');
  if (r && profile.id !== 'so') {
    registerRRunRoute(app, { module: r, prefix: base });
    registerRExamRoutes(app, { module: r, store, subject: profile, links: lessons?.links });
  }
}

/** Ogni indirizzo sotto `base` risponde con `error`, che le pagine mostrano. */
function mountUnavailable(app: FastifyInstance, base: string, error: string): void {
  for (const url of [base, `${base}/*`]) app.all(url, async (_req, reply) => reply.code(503).send({ error }));
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1']);

export function buildApp(deps: AppDeps): FastifyInstance {
  const { config, store } = deps;
  const app = Fastify({ logger: false });

  // DNS rebinding: un sito esterno può far puntare il proprio nome a 127.0.0.1, ma l'Host resta il suo. La porta è libera (Vite, SO_PORT).
  app.addHook('onRequest', async (req, reply) => {
    if (!LOCAL_HOSTS.has(req.hostname)) return reply.code(403).send({ error: `Indirizzo non accettato: apri Studio Trainer da http://localhost:${config.port}.` });
  });

  app.get('/api/health', async () => ({ ok: true }));

  registerNoteRoute(app, config);
  registerPromemoriaRoutes(app, path.join(config.contentDir, 'promemoria'));
  const modules = deps.modules ?? [];
  const { bank } = deps;
  const lessons = bank && subjectLessons(config, { profile: SUBJECTS.so, store, bank, modules });
  mountSubject(app, { profile: SUBJECTS.so, store, bank, modules, lessons });
  // Solo di Sistemi Operativi: prove e piano.
  if (bank) registerSimulationRoutes(app, { modules, bank, store });
  if (bank) registerPlanRoutes(app, { modules, bank, store, lessons });

  const others = (deps.subjects ?? []).map((s): SubjectContext | UnavailableSubject => (isUnavailable(s) ? s : { ...s, lessons: s.lessons ?? subjectLessons(config, s) }));
  for (const s of others) {
    if (isUnavailable(s)) mountUnavailable(app, apiPrefix(s.profile), s.unavailable);
    else mountSubject(app, s);
  }
  // Minuti ed elenco di «Oggi» stanno nell'archivio della prima materia: se è guasto non vanno scritti in quello di un'altra.
  const [first] = others;
  if (first && isUnavailable(first)) mountUnavailable(app, '/api/today', `«Oggi» non è disponibile: i minuti e l’elenco del giorno stanno fra i progressi di ${first.profile.label}, che non si leggono.`);
  else registerTodayRoutes(app, others.filter((s): s is SubjectContext => !isUnavailable(s)));
  app.get('/api/subjects', async () => [
    subjectOverview(config, { profile: SUBJECTS.so, store, bank, modules, lessons }),
    ...others.map((s) => (isUnavailable(s) ? unavailableOverview(s) : subjectOverview(config, s))),
  ]);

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
