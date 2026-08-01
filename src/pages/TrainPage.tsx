import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type { Template, Workout } from '../domain/types';
import WorkoutEditor from '../components/WorkoutEditor';
import { useExercises } from '../components/ExercisePicker';

export default function TrainPage() {
  const active = useLiveQuery(async () => {
    const all = await db.workouts.toArray();
    return all.find((w) => w.finishedAt === null) ?? null;
  }, []);
  const templates = useLiveQuery(() => db.templates.orderBy('updatedAt').reverse().toArray(), []);
  const exercisesById = useExercises();

  if (active === undefined) return <div className="page" />;
  if (active) {
    return (
      <div className="page">
        <div className="page-title">
          <h1>进行中</h1>
          <span className="muted">{new Date(active.startedAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })} 开始</span>
        </div>
        <WorkoutEditor workoutId={active.id} showFinish />
      </div>
    );
  }

  const startBlank = () => {
    const workout: Workout = {
      id: crypto.randomUUID(),
      name: '',
      note: '',
      startedAt: Date.now(),
      finishedAt: null,
      exercises: [],
    };
    void db.workouts.add(workout);
  };

  const startFromTemplate = (t: Template) => {
    const workout: Workout = {
      id: crypto.randomUUID(),
      templateId: t.id,
      name: t.name,
      note: '',
      startedAt: Date.now(),
      finishedAt: null,
      exercises: t.items.map((item) => ({
        id: crypto.randomUUID(),
        exerciseId: item.exerciseId,
        sets: Array.from({ length: item.targetSets }, () => ({
          id: crypto.randomUUID(),
          weight: item.targetWeight,
          reps: item.targetReps,
          isWarmup: false,
        })),
      })),
    };
    void db.workouts.add(workout);
  };

  return (
    <div className="page">
      <div className="page-title">
        <h1>开始训练</h1>
      </div>
      <div className="stack">
        <button className="primary" onClick={startBlank}>
          空手开始
        </button>
        {(templates ?? []).map((t) => (
          <div className="card" key={t.id}>
            <div className="row">
              <div className="grow">
                <h2>{t.name}</h2>
                <p className="muted" style={{ margin: '4px 0 0' }}>
                  {t.items
                    .map((i) => exercisesById.get(i.exerciseId)?.name ?? '?')
                    .join('、')}
                </p>
              </div>
              <button className="primary" onClick={() => startFromTemplate(t)}>
                开始
              </button>
            </div>
          </div>
        ))}
        {templates?.length === 0 && (
          <p className="muted">还没有模板，去“模板”页创建一个，训练更省事。</p>
        )}
      </div>
    </div>
  );
}
