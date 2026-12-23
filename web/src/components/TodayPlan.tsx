/** In cima alla home: quanto manca all'esame e cosa fare oggi, a un clic di distanza. */
import { useEffect, useState } from 'preact/hooks';
import {
  chapterTitle, EXAM_MODES, lessonPath, MAX_MINUTES_PER_DAY, MIN_MINUTES_PER_DAY, sectionName,
  type CodeKind, type ExamMode, type PlanItem, type StudyArea, type StudyPlan, type StudySettings,
} from '@so/shared';
import { api } from '../api.ts';
import { TodayBrief } from '../pages/DashboardPage.tsx';
import { KIND_PATH } from '../pages/ExerciseList.tsx';

const CODE_LABEL: Record<CodeKind, string> = { script: 'Script', program: 'C / Thread', monitor: 'Monitor' };
const AREA_LABEL: Record<StudyArea, string> = { script: 'Script', c: 'C / Thread', monitor: 'Monitor', theory: 'Teoria' };

const questions = (n: number): string => `${n} ${n === 1 ? 'domanda' : 'domande'}`;

function linkOf(item: PlanItem): { href: string; label: string } {
  switch (item.type) {
    case 'theory': {
      const query = `${item.review ? 'ripasso' : 'nuove'}=1&n=${item.count}`;
      const where = item.set === undefined ? `cap. ${item.chapter}. ${chapterTitle(item.chapter)}` : 'argomenti extra';
      return {
        href: item.set === undefined ? `/teoria/capitolo/${item.chapter}?${query}` : `/teoria/extra/${encodeURIComponent(item.set)}?${query}`,
        label: `${item.review ? 'Ripasso' : 'Quiz'}: ${questions(item.count)}, ${where}`,
      };
    }
    case 'lesson': return {
      href: lessonPath(item.chapter, item.sezione),
      // Gli approfondimenti si chiamano già come il loro titolo.
      label: item.sezione === 'approfondimenti' ? `Lezione: ${sectionName(item)}` : `Lezione ${sectionName(item)}: ${item.title}`,
    };
    case 'code': return { href: `${KIND_PATH[item.kind]}/${encodeURIComponent(item.exerciseId)}`, label: `${CODE_LABEL[item.kind]}: ${item.title}` };
    case 'numeric': return { href: `/numerici/${item.module}`, label: `Numerico: ${item.title}` };
    case 'simulation': return { href: '/simulazione', label: `Simulazione: ${EXAM_MODES[item.mode].label}` };
  }
}

function Items({ items }: { items: PlanItem[] }) {
  return (
    <ol class="plan-items">
      {items.map((item) => {
        const { href, label } = linkOf(item);
        return (
          <li key={href}>
            <a href={href}>{label}</a>
            <span class="minutes">{item.minutes} min</span>
            <small class="why">{item.reason}</small>
          </li>
        );
      })}
    </ol>
  );
}

function Today({ plan }: { plan: StudyPlan }) {
  const { items, doneMinutes, settings } = plan;
  const total = items.reduce((n, i) => n + i.minutes, 0);
  if (items.length === 0) {
    return <p class="plan-done">{doneMinutes > 0 ? `Per oggi hai finito: circa ${doneMinutes} minuti fatti.` : 'Oggi non c’è niente in scadenza.'}</p>;
  }
  return (
    <>
      <p class="hint">
        Da fare: circa {total} minuti{doneMinutes > 0 && `, dopo i ${doneMinutes} già fatti`} (ne hai previsti {settings.minutesPerDay} al giorno).
      </p>
      <p><a class="primary" href={linkOf(items[0]!).href}>Comincia dalla prima voce</a></p>
      <Items items={items} />
    </>
  );
}

function Readiness({ rows }: { rows: StudyPlan['readiness'] }) {
  return (
    <>
      <h3>Quanto sei pronto</h3>
      <ul class="plan-readiness">
        {rows.map((r) => (
          <li key={r.area}>
            <span>{AREA_LABEL[r.area]}</span>
            {r.total === 0
              ? <span class="hint">ancora nessun esercizio</span>
              : <><progress aria-label={`Preparazione: ${AREA_LABEL[r.area]}`} max={r.total} value={r.done} /><span>{r.done} su {r.total}</span></>}
          </li>
        ))}
      </ul>
      <p class="hint">Contano gli esercizi superati senza aiuti e le domande azzeccate più volte, a giorni di distanza.</p>
    </>
  );
}

function SettingsForm({ settings, onSaved }: { settings: StudySettings; onSaved: () => void }) {
  const [examDate, setExamDate] = useState(settings.examDate ?? '');
  const [mode, setMode] = useState<ExamMode>(settings.mode);
  const [minutes, setMinutes] = useState(String(settings.minutesPerDay));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const save = async (e: Event) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.saveSettings({ examDate: examDate || null, mode, minutesPerDay: Number(minutes) });
      onSaved();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };
  return (
    <form class="plan-settings" onSubmit={save}>
      <label>Data dell’esame<input type="date" value={examDate} onInput={(e) => setExamDate(e.currentTarget.value)} /></label>
      <label>Prova
        <select value={mode} onChange={(e) => setMode(e.currentTarget.value as ExamMode)}>
          {Object.values(EXAM_MODES).map((m) => <option key={m.mode} value={m.mode}>{m.label}</option>)}
        </select>
      </label>
      <label>Minuti al giorno
        <input type="number" min={MIN_MINUTES_PER_DAY} max={MAX_MINUTES_PER_DAY} step="1" required value={minutes} onInput={(e) => setMinutes(e.currentTarget.value)} />
      </label>
      <button type="submit" disabled={saving}>Salva</button>
      {error && <p class="error" role="alert">{error}</p>}
    </form>
  );
}

const countdown = (days: number): string =>
  days === 0 ? 'L’esame è oggi' : days === 1 ? 'L’esame è domani' : `Mancano ${days} giorni all’esame`;

export function TodayPlan() {
  const [plan, setPlan] = useState<StudyPlan | null>(null);
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let cancelled = false;
    api.plan().then(
      (p) => { if (!cancelled) setPlan(p); },
      () => { if (!cancelled) setFailed(true); },
    );
    return () => { cancelled = true; };
  }, [version]);

  // Senza il piano la home resta quella di prima.
  if (failed) return <TodayBrief />;
  if (!plan) return null;
  const { settings } = plan;
  const saved = () => setVersion((v) => v + 1);
  const form = <SettingsForm key={JSON.stringify(settings)} settings={settings} onSaved={saved} />;

  if (settings.examDate === null || plan.daysLeft === null) {
    return (
      <>
        <section class="plan" aria-labelledby="plan-title">
          <h2 id="plan-title">Quando hai l’esame?</h2>
          <p>Scrivi la data: ogni giorno troverai qui cosa fare, con il tempo che hai.</p>
          {form}
        </section>
        <TodayBrief />
      </>
    );
  }
  const past = plan.daysLeft < 0;
  return (
    <section class="plan" aria-labelledby="plan-title">
      <h2 id="plan-title">Oggi</h2>
      {past
        ? <p class="error" role="alert">La data dell’esame è passata: aggiorna la data.</p>
        : <p class="countdown">{countdown(plan.daysLeft)}</p>}
      {!past && plan.daysLeft <= 1 && <p>Solo ripasso: oggi niente di nuovo.</p>}
      <Today plan={plan} />
      <Readiness rows={plan.readiness} />
      <details open={past}>
        <summary>Data, prova e minuti al giorno</summary>
        {form}
      </details>
    </section>
  );
}
