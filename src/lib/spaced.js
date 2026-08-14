// 间隔重复算法 —— 忠实移植老站 backend/app/services/spaced_repetition.py
// 状态机：new → learning → mastered
// - 认识（knew_it=true）：correct_count+1，按状态推进
// - 不认识：打回 new，无复习计划

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * @param {string} status 当前状态 new|learning|mastered
 * @param {number} correctCount 累计答对数
 * @returns {[string, string|null]} [新状态, 下次复习时间 ISO 字符串或 null]
 */
export function calculateNextReview(status, correctCount) {
  const now = new Date();
  if (status === 'new') {
    return ['learning', new Date(now.getTime() + DAY_MS).toISOString()];
  }
  if (status === 'learning') {
    if (correctCount >= 3) {
      return ['mastered', new Date(now.getTime() + 7 * DAY_MS).toISOString()];
    }
    return ['learning', new Date(now.getTime() + DAY_MS).toISOString()];
  }
  if (status === 'mastered') {
    return ['mastered', new Date(now.getTime() + 7 * DAY_MS).toISOString()];
  }
  return ['new', null];
}

/**
 * 答错：一律打回 new，清除复习计划
 * @returns {[string, null]}
 */
export function handleWrongAnswer() {
  return ['new', null];
}
