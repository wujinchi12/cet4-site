// 学习进度：存储与更新（v2 格式：word → {status, correctCount, wrongCount, nextReviewAt}）
// 状态语义与老站一致：new / learning / mastered
import { calculateNextReview, handleWrongAnswer } from './spaced.js';

export const PROGRESS_KEY = 'cet4:progress';
export const FAV_KEY = 'cet4:favorites';
export const QH_KEY = 'cet4:quizHistory';
export const WD_KEY = 'cet4:wrongDetails';

const get = (k) => {
  try {
    return JSON.parse(localStorage.getItem(k) || '{}');
  } catch {
    return {};
  }
};
const getArr = (k) => {
  try {
    return JSON.parse(localStorage.getItem(k) || '[]');
  } catch {
    return [];
  }
};

export const loadProgress = () => get(PROGRESS_KEY);
export const saveProgress = (p) => localStorage.setItem(PROGRESS_KEY, JSON.stringify(p));
export const loadFavorites = () => get(FAV_KEY);
export const saveFavorites = (f) => localStorage.setItem(FAV_KEY, JSON.stringify(f));
export const loadQuizHistory = () => getArr(QH_KEY);
export const saveQuizHistory = (h) => localStorage.setItem(QH_KEY, JSON.stringify(h));
export const loadWrongDetails = () => getArr(WD_KEY);
export const saveWrongDetails = (d) => localStorage.setItem(WD_KEY, JSON.stringify(d));

/**
 * 记录一次作答（与老站 progress.py 的 update 语义一致）
 * @param {object} progress 进度对象（原地修改）
 * @param {string} word 单词
 * @param {boolean} knewIt 是否答对
 */
export function updateProgress(progress, word, knewIt) {
  const p = progress[word] || { status: 'new', correctCount: 0, wrongCount: 0, nextReviewAt: null };
  if (knewIt) {
    p.correctCount += 1;
    const [s, t] = calculateNextReview(p.status, p.correctCount);
    p.status = s;
    p.nextReviewAt = t;
  } else {
    p.wrongCount += 1;
    const [s, t] = handleWrongAnswer(p.status);
    p.status = s;
    p.nextReviewAt = t;
  }
  progress[word] = p;
  return p;
}
