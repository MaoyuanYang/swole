import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useExercises } from '../components/ExercisePicker';
import { db } from '../db/db';
import { computePR, volumeSeries, type Bucket } from '../domain/stats';
import { MUSCLE_GROUPS, WEIGHT_TYPE_LABEL, type MuscleGroup } from '../domain/types';
import { formatWeight, useBodyWeight, useUnit } from '../units';

type Dimension = 'total' | 'muscle' | 'exercise';

export default function StatsPage() {
  const workouts = useLiveQuery(() => db.workouts.toArray(), []);
  const exercises = useLiveQuery(() => db.exercises.toArray(), []);
  const exercisesById = useExercises();
  const [unit] = useUnit();
  const [bodyWeight] = useBodyWeight();
  const [bucket, setBucket] = useState<Bucket>('week');
  const [dimension, setDimension] = useState<Dimension>('total');
  const [muscle, setMuscle] = useState<MuscleGroup>('胸');
  const [exerciseId, setExerciseId] = useState<string>('');

  const prs = useMemo(() => {
    if (!workouts || !exercises) return [];
    return exercises
      .map((e) => ({ exercise: e, pr: computePR(workouts, e) }))
      .filter((x): x is { exercise: (typeof x)['exercise']; pr: NonNullable<typeof x.pr> } => !!x.pr)
      .sort((a, b) => b.pr.achievedAt - a.pr.achievedAt);
  }, [workouts, exercises]);

  const series = useMemo(() => {
    if (!workouts) return [];
    const filter =
      dimension === 'muscle'
        ? { muscleGroup: muscle }
        : dimension === 'exercise' && exerciseId
          ? { exerciseId }
          : undefined;
    return volumeSeries(workouts, bucket, bodyWeight, filter, exercisesById);
  }, [workouts, bucket, bodyWeight, dimension, muscle, exerciseId, exercisesById]);

  return (
    <div className="page">
      <div className="page-title">
        <h1>统计</h1>
        <Link to="/settings">
          <button>设置</button>
        </Link>
      </div>

      <h2 style={{ margin: '0 0 8px' }}>训练日历</h2>
      <Calendar workouts={workouts ?? []} />

      <h2 style={{ margin: '20px 0 8px' }}>容量趋势</h2>
      <div className="card">
        <div className="row" style={{ marginBottom: 8, flexWrap: 'wrap' }}>
          {(['total', 'muscle', 'exercise'] as Dimension[]).map((d) => (
            <span
              key={d}
              className={`chip ${dimension === d ? 'selected' : ''}`}
              style={{ cursor: 'pointer' }}
              onClick={() => setDimension(d)}
            >
              {d === 'total' ? '总容量' : d === 'muscle' ? '按肌群' : '按动作'}
            </span>
          ))}
          <span className="spacer" />
          {(['week', 'month'] as Bucket[]).map((b) => (
            <span
              key={b}
              className={`chip ${bucket === b ? 'selected' : ''}`}
              style={{ cursor: 'pointer' }}
              onClick={() => setBucket(b)}
            >
              {b === 'week' ? '按周' : '按月'}
            </span>
          ))}
        </div>
        {dimension === 'muscle' && (
          <div style={{ marginBottom: 8 }}>
            {MUSCLE_GROUPS.map((m) => (
              <span
                key={m}
                className={`chip ${muscle === m ? 'selected' : ''}`}
                style={{ cursor: 'pointer', marginBottom: 6 }}
                onClick={() => setMuscle(m)}
              >
                {m}
              </span>
            ))}
          </div>
        )}
        {dimension === 'exercise' && (
          <select value={exerciseId} onChange={(e) => setExerciseId(e.target.value)} style={{ marginBottom: 8 }}>
            <option value="">选择动作</option>
            {(exercises ?? []).map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
        )}
        {series.length > 0 ? (
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={series.map((p) => ({ ...p, volume: Math.round(p.volume) }))}>
              <CartesianGrid stroke="#38383a" vertical={false} />
              <XAxis dataKey="key" tick={{ fontSize: 10, fill: '#8e8e93' }} />
              <YAxis tick={{ fontSize: 10, fill: '#8e8e93' }} width={50} />
              <Tooltip
                contentStyle={{ background: '#2c2c2e', border: 'none', borderRadius: 8 }}
                labelStyle={{ color: '#8e8e93' }}
                formatter={(v) => [`${v}${unit}`, '容量']}
              />
              <Bar dataKey="volume" fill="#ff9f0a" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <p className="muted">暂无数据</p>
        )}
      </div>

      <h2 style={{ margin: '20px 0 8px' }}>个人纪录</h2>
      <div className="card">
        {prs.map(({ exercise, pr }) => (
          <div className="list-item" key={exercise.id}>
            <div>
              <div>{exercise.name}</div>
              <div className="muted">
                {new Date(pr.achievedAt).toLocaleDateString('zh-CN')}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              {exercise.weightType === 'bodyweight' && pr.maxWeight === 0 ? (
                <div>{pr.maxReps} 次</div>
              ) : exercise.weightType === 'bodyweight' ? (
                <div>
                  +{formatWeight(pr.maxWeight, unit)} × {pr.maxWeightReps}
                </div>
              ) : (
                <div>
                  {formatWeight(pr.maxWeight, unit)} × {pr.maxWeightReps}
                </div>
              )}
              {pr.bestE1rm !== null && (
                <div className="muted">估算1RM {formatWeight(pr.bestE1rm, unit)}</div>
              )}
              <div className="muted" style={{ fontSize: 11 }}>
                {WEIGHT_TYPE_LABEL[exercise.weightType]}
              </div>
            </div>
          </div>
        ))}
        {prs.length === 0 && <p className="muted">完成训练后这里会显示 PR</p>}
      </div>
    </div>
  );
}

function Calendar({ workouts }: { workouts: import('../domain/types').Workout[] }) {
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  const trainedDays = useMemo(() => {
    const days = new Set<string>();
    for (const w of workouts) {
      if (!w.finishedAt) continue;
      const d = new Date(w.finishedAt);
      days.add(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`);
    }
    return days;
  }, [workouts]);

  const year = month.getFullYear();
  const mon = month.getMonth();
  const firstDow = (new Date(year, mon, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, mon + 1, 0).getDate();
  const today = new Date();
  const todayKey = `${today.getFullYear()}-${today.getMonth()}-${today.getDate()}`;

  const cells: (number | null)[] = [
    ...Array.from({ length: firstDow }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  return (
    <div className="card">
      <div className="row" style={{ marginBottom: 8 }}>
        <button onClick={() => setMonth(new Date(year, mon - 1, 1))}>‹</button>
        <strong className="grow" style={{ textAlign: 'center' }}>
          {year} 年 {mon + 1} 月
        </strong>
        <button onClick={() => setMonth(new Date(year, mon + 1, 1))}>›</button>
      </div>
      <div className="calendar">
        {['一', '二', '三', '四', '五', '六', '日'].map((d) => (
          <div className="head" key={d}>
            {d}
          </div>
        ))}
        {cells.map((day, i) => {
          if (day === null) return <div key={i} />;
          const key = `${year}-${mon}-${day}`;
          const cls = ['cell', trainedDays.has(key) ? 'trained' : '', key === todayKey ? 'today' : '']
            .filter(Boolean)
            .join(' ');
          return (
            <div className={cls} key={i}>
              {day}
            </div>
          );
        })}
      </div>
    </div>
  );
}
