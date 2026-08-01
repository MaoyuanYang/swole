import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate, useParams } from 'react-router-dom';
import WorkoutEditor from '../components/WorkoutEditor';
import { useExercises } from '../components/ExercisePicker';
import { db } from '../db/db';
import { workoutVolume } from '../domain/stats';
import { formatWeight, useBodyWeight, useUnit } from '../units';

export default function HistoryPage() {
  const { id } = useParams();
  if (id) return <HistoryDetail id={id} />;
  return <HistoryList />;
}

function HistoryList() {
  const workouts = useLiveQuery(
    () => db.workouts.orderBy('startedAt').reverse().toArray(),
    [],
  );
  const exercisesById = useExercises();
  const [unit] = useUnit();
  const [bodyWeight] = useBodyWeight();
  const finished = (workouts ?? []).filter((w) => w.finishedAt !== null);

  return (
    <div className="page">
      <div className="page-title">
        <h1>历史</h1>
      </div>
      {finished.map((w) => (
        <Link to={`/history/${w.id}`} key={w.id} style={{ textDecoration: 'none', color: 'inherit' }}>
          <div className="card">
            <div className="row">
              <div className="grow">
                <h2>{w.name || '未命名训练'}</h2>
                <p className="muted" style={{ margin: '4px 0 0' }}>
                  {new Date(w.startedAt).toLocaleDateString('zh-CN', {
                    month: 'long',
                    day: 'numeric',
                    weekday: 'short',
                  })}
                  {' · '}
                  {Math.round((w.finishedAt! - w.startedAt) / 60000)} 分钟
                </p>
              </div>
              <span className="muted">
                {formatWeight(workoutVolume(w, exercisesById, bodyWeight), unit)}
              </span>
            </div>
          </div>
        </Link>
      ))}
      {finished.length === 0 && <p className="muted">还没有完成的训练</p>}
    </div>
  );
}

function HistoryDetail({ id }: { id: string }) {
  const navigate = useNavigate();
  const workout = useLiveQuery(() => db.workouts.get(id), [id]);
  const exercisesById = useExercises();
  const [unit] = useUnit();
  const [bodyWeight] = useBodyWeight();

  if (!workout) return <div className="page" />;

  const remove = async () => {
    await db.workouts.delete(id);
    navigate('/history');
  };

  return (
    <div className="page">
      <div className="page-title">
        <h1>{workout.name || '训练详情'}</h1>
        <button className="danger" onClick={() => void remove()}>
          删除
        </button>
      </div>
      <p className="muted">
        {new Date(workout.startedAt).toLocaleString('zh-CN')}
        {workout.finishedAt &&
          ` · ${Math.round((workout.finishedAt - workout.startedAt) / 60000)} 分钟 · 总容量 ${formatWeight(
            workoutVolume(workout, exercisesById, bodyWeight),
            unit,
          )}`}
      </p>
      <div className="card">
        {workout.exercises.map((we) => {
          const exercise = exercisesById.get(we.exerciseId);
          return (
            <div key={we.id} style={{ marginBottom: 8 }}>
              <strong>{exercise?.name ?? '未知动作'}</strong>
              <span className="muted">
                {'　'}
                {we.sets
                  .map((s) => {
                    const type = s.weightType ?? exercise?.weightType ?? 'barbell';
                    const wStr =
                      type === 'bodyweight'
                        ? '自重'
                        : type === 'weighted_bodyweight'
                          ? `+${formatWeight(s.weight, unit)}`
                          : formatWeight(s.weight, unit);
                    return `${s.isWarmup ? '(热)' : ''}${wStr}×${s.reps}`;
                  })
                  .join('，')}
              </span>
            </div>
          );
        })}
        {workout.note && <p className="muted">备注：{workout.note}</p>}
      </div>
      <h2 style={{ margin: '16px 0 8px' }}>编辑</h2>
      <WorkoutEditor workoutId={id} showFinish={false} />
    </div>
  );
}
