// 用法: node scripts/build-exercises.mjs [数据集目录]
// 从 exercises-dataset 生成 public/exercises/data.json，并拷贝图片/GIF。
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { OVERRIDES } from './overrides.mjs';
import {
  DROP_CATEGORIES,
  MUSCLE_MAP,
  MUSCLE_ORDER,
  PHRASES,
  WEIGHT_TYPE_MAP,
  WORDS,
} from './dictionaries.mjs';

const DATASET = resolve(process.argv[2] ?? 'C:/Users/ymy/AppData/Local/Temp/opencode/exercises-dataset');
const OUT_DIR = resolve('public/exercises');
const IMG_OUT = join(OUT_DIR, 'img');
const GIF_OUT = join(OUT_DIR, 'gif');

const raw = JSON.parse(readFileSync(join(DATASET, 'data/exercises.json'), 'utf8'));

// ---- 翻译 ----
const phraseKeys = Object.keys(PHRASES).sort((a, b) => b.split(' ').length - a.split(' ').length);
const untranslated = new Map();

function translateName(name, id) {
  if (OVERRIDES[id]) return { zh: OVERRIDES[id], partial: false };
  let text = name
    .toLowerCase()
    .replace(/45в°/g, '45°')
    .replace(/[()]/g, ' $& ')
    .replace(/v\.\s*2/g, '第二版')
    .replace(/v\.\s*3/g, '第三版')
    .replace(/\//g, ' / ')
    .replace(/\s+/g, ' ')
    .trim();
  for (const key of phraseKeys) {
    text = text.split(key).join(`${PHRASES[key]}`);
  }
  const parts = [];
  let partial = false;
  let tokens = text.split(' ');
  tokens = tokens.map((t) => {
    if (/[\u4e00-\u9fff]/.test(t) || /^[0-9°/().-]+$/.test(t) || t === '') return t;
    if (t in WORDS) return WORDS[t];
    if (/^[a-z.-]+$/.test(t)) {
      untranslated.set(t, (untranslated.get(t) ?? 0) + 1);
      partial = true;
    }
    return t;
  });
  for (const part of tokens.join(' ').split(' ')) {
    if (part) parts.push(part);
  }
  let zh = parts
    .join(' ')
    .replace(/ ([\u4e00-\u9fff])/g, '$1')
    .replace(/([\u4e00-\u9fff]) /g, '$1')
    .replace(/\( /g, '（')
    .replace(/ \)/g, '）')
    .replace(/\(/g, '（')
    .replace(/\)/g, '）')
    .trim();
  return { zh, partial };
}

// ---- 映射 ----
function mapMuscles(e) {
  const groups = new Set();
  const terms = [e.category, e.target, ...(e.secondary_muscles ?? [])];
  for (const term of terms) {
    const g = MUSCLE_MAP[String(term).toLowerCase()];
    if (g) groups.add(g);
  }
  return MUSCLE_ORDER.filter((g) => groups.has(g));
}

function mapWeightType(e) {
  return WEIGHT_TYPE_MAP[e.equipment] ?? 'barbell';
}

// ---- 主流程 ----
const kept = raw.filter((e) => !DROP_CATEGORIES.has(e.category));
const seenZh = new Map();
const out = [];
let partialCount = 0;

for (const e of kept) {
  const { zh, partial } = translateName(e.name, e.id);
  if (partial) partialCount++;
  let finalZh = zh;
  if (seenZh.has(finalZh)) {
    const n = seenZh.get(finalZh) + 1;
    seenZh.set(finalZh, n);
    finalZh = `${zh}（${n}）`;
  } else {
    seenZh.set(finalZh, 1);
  }
  const common = Boolean(OVERRIDES[e.id]);
  const imgFile = e.image.replace('images/', '');
  const gifFile = e.gif_url.replace('videos/', '');
  out.push({
    id: e.id,
    name: finalZh,
    nameEn: e.name,
    muscleGroups: mapMuscles(e),
    weightType: mapWeightType(e),
    common,
    image: `exercises/img/${imgFile}`,
    gif: common ? `exercises/gif/${gifFile}` : undefined,
    steps: e.instruction_steps?.zh ?? [e.instructions?.zh ?? ''],
  });
}

// 校验 override id 都存在
for (const id of Object.keys(OVERRIDES)) {
  if (!raw.some((e) => e.id === id)) console.error(`!! override id ${id} 在数据集中不存在`);
}

rmSync(OUT_DIR, { recursive: true, force: true });
mkdirSync(IMG_OUT, { recursive: true });
mkdirSync(GIF_OUT, { recursive: true });

let imgCopied = 0;
let gifCopied = 0;
for (const e of kept) {
  const imgSrc = join(DATASET, e.image);
  if (existsSync(imgSrc)) {
    copyFileSync(imgSrc, join(IMG_OUT, e.image.replace('images/', '')));
    imgCopied++;
  }
  if (OVERRIDES[e.id]) {
    const gifSrc = join(DATASET, e.gif_url);
    if (existsSync(gifSrc)) {
      copyFileSync(gifSrc, join(GIF_OUT, e.gif_url.replace('videos/', '')));
      gifCopied++;
    }
  }
}

writeFileSync(join(OUT_DIR, 'data.json'), JSON.stringify(out));

console.log(`动作: ${out.length}（原始 ${raw.length}，丢弃 cardio/neck ${raw.length - kept.length}）`);
console.log(`常用: ${Object.keys(OVERRIDES).length}，图片: ${imgCopied}，GIF: ${gifCopied}`);
console.log(`含未译词的名字: ${partialCount}`);
const top = [...untranslated.entries()].sort((a, b) => b[1] - a[1]);
console.log(`未译词 ${top.length} 个:`, top.slice(0, 60).map(([w, c]) => `${w}:${c}`).join(' '));
