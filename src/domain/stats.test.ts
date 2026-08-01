import { describe, expect, it } from 'vitest';
import { bucketKey, computePR, epley1rm, lastPerformance, setVolume, volumeSeries, workoutVolume } from './stats';
import type { Exercise, Workout } from './types';

const w = (over: Partial<Workout>): Workout => ({
  id: 'w1',
  name: '',
  note: '',
  startedAt: 0,
  finishedAt: 1,
  exercises: [],
  ...over,
});

const ex = (over: Partial<Exercise>): Exercise => ({
  id: 'e1',
  name: '测试',
  muscleGroups: ['胸'],
  weightType: 'barbell',
  isCustom: false,
  createdAt: 0,
  ...over,
});

describe('epley1rm', () => {
  it('1 次即重量本身', () => {
    expect(epley1rm(100, 1)).toBe(100);
  });
  it('多次按 Epley 公式', () => {
    expect(epley1rm(100, 10)).toBeCloseTo(133.33, 1);
  });
});

describe('computePR', () => {
  const bench = ex({ id: 'bench' });
  const workouts: Workout[] = [
    w({
      id: 'a',
      finishedAt: 100,
      exercises: [
        {
          id: 'we1',
          exerciseId: 'bench',
          sets: [
            { id: 's1', weight: 40, reps: 10, isWarmup: true },
            { id: 's2', weight: 60, reps: 8, isWarmup: false },
          ],
        },
      ],
    }),
    w({
      id: 'b',
      finishedAt: 200,
      exercises: [
        {
          id: 'we2',
          exerciseId: 'bench',
          sets: [{ id: 's3', weight: 62.5, reps: 5, isWarmup: false }],
        },
      ],
    }),
  ];

  it('热身组不计入 PR', () => {
    const pr = computePR(workouts, bench)!;
    expect(pr.maxWeight).toBe(62.5);
    expect(pr.achievedAt).toBe(200);
  });

  it('杠铃动作给出估算 1RM', () => {
    const pr = computePR(workouts, bench)!;
    expect(pr.bestE1rm).toBeCloseTo(Math.round(epley1rm(60, 8) * 10) / 10, 5);
  });

  it('自重动作 PR 按最大次数', () => {
    const pullup = ex({ id: 'pullup', weightType: 'bodyweight' });
    const bw: Workout[] = [
      w({
        id: 'c',
        finishedAt: 50,
        exercises: [
          {
            id: 'we3',
            exerciseId: 'pullup',
            sets: [{ id: 's4', weight: 0, reps: 12, isWarmup: false }],
          },
        ],
      }),
    ];
    const pr = computePR(bw, pullup)!;
    expect(pr.maxReps).toBe(12);
    expect(pr.bestE1rm).toBeNull();
  });

  it('自主动作的单组可加负重，按负重自重计 PR', () => {
    const pullup = ex({ id: 'pullup', weightType: 'bodyweight' });
    const data: Workout[] = [
      w({
        id: 'c',
        finishedAt: 50,
        exercises: [
          {
            id: 'we3',
            exerciseId: 'pullup',
            sets: [
              { id: 's4', weight: 0, reps: 12, isWarmup: false },
              { id: 's5', weight: 10, reps: 5, isWarmup: false, weightType: 'weighted_bodyweight' },
            ],
          },
        ],
      }),
    ];
    const pr = computePR(data, pullup)!;
    expect(pr.maxWeight).toBe(10);
    expect(pr.maxReps).toBe(12);
    expect(pr.bestE1rm).toBeNull();
  });

  it('没做过的动作返回 null', () => {
    expect(computePR(workouts, ex({ id: 'squat' }))).toBeNull();
  });
});

describe('setVolume', () => {
  it('杠铃组 = 重量×次数，热身组为 0', () => {
    expect(setVolume({ id: 'x', weight: 60, reps: 8, isWarmup: false }, 'barbell', 70)).toBe(480);
    expect(setVolume({ id: 'x', weight: 60, reps: 8, isWarmup: true }, 'barbell', 70)).toBe(0);
  });

  it('自重组 = 体重×次数', () => {
    expect(setVolume({ id: 'x', weight: 0, reps: 10, isWarmup: false }, 'bodyweight', 70)).toBe(700);
  });

  it('负重自重组 = (体重+附加)×次数', () => {
    expect(setVolume({ id: 'x', weight: 20, reps: 8, isWarmup: false }, 'weighted_bodyweight', 70)).toBe(720);
  });

  it('Set 上的类型覆盖 Exercise 默认', () => {
    expect(
      setVolume(
        { id: 'x', weight: 20, reps: 8, isWarmup: false, weightType: 'weighted_bodyweight' },
        'bodyweight',
        70,
      ),
    ).toBe(720);
  });
});

describe('workoutVolume', () => {
  it('汇总各动作容量', () => {
    const map = new Map([
      ['a', ex({ id: 'a' })],
      ['b', ex({ id: 'b', weightType: 'bodyweight' })],
    ]);
    const volume = workoutVolume(
      w({
        exercises: [
          { id: 'we1', exerciseId: 'a', sets: [{ id: 's1', weight: 60, reps: 8, isWarmup: false }] },
          { id: 'we2', exerciseId: 'b', sets: [{ id: 's2', weight: 0, reps: 10, isWarmup: false }] },
        ],
      }),
      map,
      70,
    );
    expect(volume).toBe(480 + 700);
  });
});

describe('bucketKey', () => {
  it('month 格式为 YYYY-MM', () => {
    expect(bucketKey(new Date(2026, 0, 15).getTime(), 'month')).toBe('2026-01');
  });
  it('week 以周一为起点', () => {
    const wed = new Date(2026, 0, 14).getTime(); // 2026-01-14 周三
    expect(bucketKey(wed, 'week')).toBe('2026-01-12');
  });
});

describe('volumeSeries', () => {
  it('忽略进行中的训练并按 key 排序', () => {
    const map = new Map([['a', ex({ id: 'a' })]]);
    const workouts: Workout[] = [
      w({
        id: 'done',
        finishedAt: new Date(2026, 0, 5).getTime(),
        exercises: [
          {
            id: 'we1',
            exerciseId: 'a',
            sets: [{ id: 's1', weight: 50, reps: 10, isWarmup: false }],
          },
        ],
      }),
      w({
        id: 'open',
        finishedAt: null,
        startedAt: new Date(2026, 0, 6).getTime(),
        exercises: [
          {
            id: 'we2',
            exerciseId: 'a',
            sets: [{ id: 's2', weight: 999, reps: 10, isWarmup: false }],
          },
        ],
      }),
    ];
    const series = volumeSeries(workouts, 'month', 70, undefined, map);
    expect(series).toEqual([{ key: '2026-01', volume: 500 }]);
  });

  it('按肌群过滤', () => {
    const map = new Map([
      ['a', ex({ id: 'a', muscleGroups: ['胸'] })],
      ['b', ex({ id: 'b', muscleGroups: ['背'] })],
    ]);
    const workouts: Workout[] = [
      w({
        id: 'done',
        finishedAt: new Date(2026, 0, 5).getTime(),
        exercises: [
          { id: 'we1', exerciseId: 'a', sets: [{ id: 's1', weight: 50, reps: 10, isWarmup: false }] },
          { id: 'we2', exerciseId: 'b', sets: [{ id: 's2', weight: 50, reps: 10, isWarmup: false }] },
        ],
      }),
    ];
    const series = volumeSeries(workouts, 'month', 70, { muscleGroup: '背' }, map);
    expect(series).toEqual([{ key: '2026-01', volume: 500 }]);
  });
});

describe('lastPerformance', () => {
  it('返回 before 之前最近一次含该动作的训练', () => {
    const workouts: Workout[] = [
      w({
        id: 'old',
        finishedAt: 100,
        exercises: [
          { id: 'we1', exerciseId: 'bench', sets: [{ id: 's1', weight: 50, reps: 10, isWarmup: false }] },
        ],
      }),
      w({
        id: 'new',
        finishedAt: 300,
        exercises: [
          { id: 'we2', exerciseId: 'bench', sets: [{ id: 's2', weight: 60, reps: 8, isWarmup: false }] },
        ],
      }),
    ];
    expect(lastPerformance(workouts, 'bench', 200)?.at).toBe(100);
    expect(lastPerformance(workouts, 'bench', 400)?.at).toBe(300);
    expect(lastPerformance(workouts, 'squat', 400)).toBeNull();
  });
});
