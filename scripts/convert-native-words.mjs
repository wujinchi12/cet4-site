// 将原站原生词库（四级词汇.docx + cet4_phonetics.json）转换为新站 words.json
// 完整复刻老站管线：parse_docx → 去重 → seed_fix_words → extract_pos → seed_cet4_phonetics
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OLD = path.join(__dirname, '..', '..', 'cet4-vocab-master');
const TARGET = path.join(__dirname, '..', 'src', 'data', 'words.json');

// ---------- 1. 解析 docx 段落（等价 parse_docx） ----------
const paragraphs = readFileSync(path.join(__dirname, '_docx_paragraphs.txt'), 'utf8')
  .split(/\r?\n/)
  .map((s) => s.trim())
  .filter(Boolean);

const seen = new Set();
const entries = [];
for (const line of paragraphs) {
  const idx = line.search(/\s/);
  if (idx < 0) continue; // 只有一个词，跳过（与老站一致）
  const english = line.slice(0, idx).trim();
  const chinese = line.slice(idx).trim();
  if (!english || !chinese) continue;
  const key = english.toLowerCase() + '\u0000' + chinese;
  if (seen.has(key)) continue;
  seen.add(key);
  entries.push({ english, chinese });
}

// ---------- 2. 词条修复（等价 seed_fix_words.py） ----------
const FIXES = [
  { find: "o'clock=of", english: "o'clock", oldChinese: "the clock …点钟", newChinese: "…点钟" },
  { find: 'reservior', english: 'reservoir' },
];
for (const e of entries) {
  for (const f of FIXES) {
    if (e.english === f.find) {
      e.english = f.english;
      if (f.oldChinese !== undefined && e.chinese === f.oldChinese) e.chinese = f.newChinese;
    }
  }
}

// ---------- 3. 词性启发式（等价 enrich_words.extract_pos） ----------
const NOUN_SUFFIXES = ["tion", "sion", "ment", "ness", "ity", "ty", "ance", "ence", "ure", "dom", "ship", "hood", "ology", "ism", "ist", "er", "or", "ee", "ian", "th", "tude", "sure", "cy", "ry", "phy", "gy", "my"];
const VERB_SUFFIXES = ["ate", "ize", "ify", "ise"];
const ADJ_SUFFIXES = ["ive", "ous", "ious", "ful", "less", "able", "ible", "al", "ial", "ic", "ish", "ary", "ory", "like", "some"];

function extractPos(english, chinese) {
  const eng = english.toLowerCase();
  const parts = chinese.replace(/，/g, ',').split(',').map((p) => p.trim());
  const hasAdj = parts.some((p) => p.endsWith('的'));
  const hasAdv = parts.some((p) => p.endsWith('地'));
  const matchSuffix = (list) => list.some((s) => eng.endsWith(s) && eng.length > s.length + 1);
  const isNoun = matchSuffix(NOUN_SUFFIXES);
  const isVerb = matchSuffix(VERB_SUFFIXES);
  const isAdj = matchSuffix(ADJ_SUFFIXES);
  const isAdv = eng.endsWith('ly') && eng.length > 4;
  const tags = [];
  if (isNoun || (!isVerb && !isAdj && !isAdv)) tags.push('n.');
  if (isVerb || parts.some((p) => p.endsWith('化'))) tags.push('v.');
  if (isAdj || hasAdj) tags.push('adj.');
  if (isAdv || hasAdv) tags.push('adv.');
  if (!tags.length) tags.push('other');
  return tags.join(' ');
}

// ---------- 4. 音标回填（等价 seed_cet4_phonetics.py） ----------
const phonetics = JSON.parse(readFileSync(path.join(OLD, 'backend', 'scripts', 'cet4_phonetics.json'), 'utf8'));
const override = JSON.parse(readFileSync(path.join(OLD, 'backend', 'scripts', 'cet4_phonetics_override.json'), 'utf8'));

// ---------- 5. 输出 words.json ----------
const list = entries.map((e) => {
  const key = e.english.toLowerCase();
  return {
    word: e.english,
    phonetic: phonetics[key] || override[key] || '',
    pos: extractPos(e.english, e.chinese),
    meaning: e.chinese,
    example: '',
    exampleCn: '',
  };
});

const out = {
  meta: {
    name: 'CET-4 词汇（原站原生词库）',
    source: '来自原站 backend/四级词汇.docx + cet4_phonetics.json（Anki 音标），完整复刻老站 seed 管线',
    updated: new Date().toISOString().slice(0, 10),
  },
  list,
};

writeFileSync(TARGET, JSON.stringify(out, null, 2) + '\n', 'utf8');

const withPhonetic = list.filter((w) => w.phonetic).length;
console.log(`完成：共 ${list.length} 词（docx 段落 ${paragraphs.length}，去重后 ${entries.length}）`);
console.log(`有音标: ${withPhonetic}（${((withPhonetic / list.length) * 100).toFixed(1)}%）`);
