import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { exportAll, importAll, resetExerciseLibrary, type ExportData } from '../db/db';
import { useBodyWeight, useUnit, type Unit } from '../units';

export default function SettingsPage() {
  const [unit, setUnit] = useUnit();
  const [bodyWeight, setBodyWeight] = useBodyWeight();
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState('');
  const navigate = useNavigate();

  const doExport = async () => {
    const data = await exportAll();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `swole-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const doImport = async (file: File) => {
    try {
      const text = await file.text();
      const data = JSON.parse(text) as ExportData;
      if (!confirm('导入会覆盖当前全部数据，确定继续？')) return;
      await importAll(data);
      setMessage('导入成功');
      setTimeout(() => navigate('/train'), 800);
    } catch (e) {
      setMessage(`导入失败：${e instanceof Error ? e.message : '文件格式错误'}`);
    }
  };

  return (
    <div className="page">
      <div className="page-title">
        <h1>设置</h1>
      </div>

      <div className="card">
        <h2 style={{ marginBottom: 8 }}>重量单位</h2>
        {(['kg', 'lb'] as Unit[]).map((u) => (
          <span
            key={u}
            className={`chip ${unit === u ? 'selected' : ''}`}
            style={{ cursor: 'pointer' }}
            onClick={() => setUnit(u)}
          >
            {u === 'kg' ? '公斤 (kg)' : '磅 (lb)'}
          </span>
        ))}
        <p className="muted" style={{ marginBottom: 0 }}>
          数据统一以 kg 存储，切换单位只影响显示与录入。
        </p>
      </div>

      <div className="card">
        <h2 style={{ marginBottom: 8 }}>体重</h2>
        <div className="row">
          <input
            type="number"
            inputMode="decimal"
            min={0}
            placeholder="kg"
            value={bodyWeight || ''}
            onChange={(e) => {
              const v = parseFloat(e.target.value);
              setBodyWeight(Number.isNaN(v) ? 0 : v);
            }}
            style={{ maxWidth: 120 }}
          />
          <span className="muted">kg</span>
        </div>
        <p className="muted" style={{ marginBottom: 0 }}>
          用于自重动作的容量统计：自重 = 体重×次数，负重自重 = (体重+附加)×次数。按当前体重计算，不追溯历史。
        </p>
      </div>

      <div className="card">
        <h2 style={{ marginBottom: 8 }}>动作库</h2>
        <button
          onClick={() => {
            if (confirm('重置会恢复全部预置动作的默认名称（你的改名将丢失），自建动作不受影响。继续？')) {
              void resetExerciseLibrary().then(() => setMessage('动作库已重置'));
            }
          }}
        >
          重置预置动作库
        </button>
      </div>

      <div className="card">
        <h2 style={{ marginBottom: 8 }}>备份</h2>
        <div className="row">
          <button className="primary grow" onClick={() => void doExport()}>
            导出 JSON
          </button>
          <button className="grow" onClick={() => fileRef.current?.click()}>
            导入 JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void doImport(f);
              e.target.value = '';
            }}
          />
        </div>
        {message && <p className="muted">{message}</p>}
        <p className="muted" style={{ marginBottom: 0 }}>
          导入会完全覆盖现有数据。建议定期导出备份。
        </p>
      </div>

      <div className="card">
        <p className="muted" style={{ margin: 0, fontSize: 12 }}>
          动作数据来源：exercises-dataset（MIT）；动作图片与演示 © Gym visual（gymvisual.com），获授权以 180×180 分辨率分发。
        </p>
      </div>
    </div>
  );
}
