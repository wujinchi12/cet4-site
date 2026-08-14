// 验证 spaced.js / quiz.js 与老站 Python 逻辑一致
import { calculateNextReview, handleWrongAnswer } from '../src/lib/spaced.js';
import { generateChoice, generateFill, generateMatch, gradeAnswers } from '../src/lib/quiz.js';

let pass = 0;
let fail = 0;
const ok = (cond, name) => {
  if (cond) { pass++; console.log('✓', name); }
  else { fail++; console.log('✗', name); }
};

// ---- spaced.js ----
const DAY = 24 * 60 * 60 * 1000;
let [s, t] = calculateNextReview('new', 0);
ok(s === 'learning' && t && new Date(t).getTime() - Date.now() < DAY + 5000, 'new→learning(+1d)');

[s] = calculateNextReview('learning', 1);
ok(s === 'learning', 'learning(c=1)→learning');

[s] = calculateNextReview('learning', 2);
ok(s === 'learning', 'learning(c=2)→learning');

[s, t] = calculateNextReview('learning', 3);
ok(s === 'mastered' && new Date(t).getTime() - Date.now() > 6 * DAY, 'learning(c=3)→mastered(+7d)');

[s, t] = calculateNextReview('mastered', 5);
ok(s === 'mastered' && new Date(t).getTime() - Date.now() > 6 * DAY, 'mastered→mastered(+7d)');

[s, t] = handleWrongAnswer('mastered');
ok(s === 'new' && t === null, '答错→new(无复习计划)');

// ---- quiz.js ----
const words = [
  { word: 'abandon', meaning: '抛弃；放弃' }, { word: 'ability', meaning: '能力' },
  { word: 'absorb', meaning: '吸收' }, { word: 'accept', meaning: '接受' },
  { word: 'access', meaning: '访问' }, { word: 'achieve', meaning: '实现' },
  { word: 'adapt', meaning: '适应' }, { word: 'adjust', meaning: '调整' },
  { word: 'admire', meaning: '钦佩' }, { word: 'advance', meaning: '前进' },
];
const selected = words.slice(0, 3);

const choice = generateChoice(words, selected, 'en_to_cn');
ok(choice.length === 3, 'choice 题数=3');
ok(choice.every((q) => q.options.length === 4 && q.options.includes(q.correct_answer)), 'choice 每题4选项且含正确答案');

const choiceCn = generateChoice(words, selected, 'cn_to_en');
ok(choiceCn.every((q) => q.options.includes(q.correct_answer)), 'cn_to_en 选项含正确答案');

const fill = generateFill(selected, 'en_to_cn');
ok(fill.length === 3 && fill[0].correct_answer === '抛弃；放弃', 'fill 生成正确');

const match = generateMatch(selected, 'en_to_cn');
ok(match[0].pairs.length === 3 && match[0].pairs.every((p) => p.left !== p.shuffled_right || p.pairs.length === 1), 'match 生成正确');

const wordsMap = new Map(words.map((w) => [w.word, w]));
const g = gradeAnswers('choice', 'en_to_cn',
  [{ word: 'abandon', answer: '抛弃；放弃' }, { word: 'ability', answer: '错误答案' }], wordsMap);
ok(g.correct === 1 && g.wrong === 1 && g.results.length === 2, 'grade 判分正确');

const g2 = gradeAnswers('fill', 'en_to_cn', [{ word: 'abandon', answer: '  抛弃；放弃 ' }], wordsMap);
ok(g2.correct === 1, 'fill 判分去空格/大小写');

console.log(`\n${pass} 通过, ${fail} 失败`);
process.exit(fail ? 1 : 0);
