// 出题与判分 —— 忠实移植老站 backend/app/services/quiz_generator.py
// 三种题型：choice 选择 / fill 填空 / match 配对；方向 en_to_cn / cn_to_en
// 老站在服务端生成，新架构无服务器，改在浏览器端用词库生成（逻辑一致）

function sample(arr, n) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n);
}

function shuffle(arr) {
  return sample(arr, arr.length);
}

/**
 * 生成选择题
 * @param {Array} allWords 词库（干扰项来源）
 * @param {Array} selected 本轮选中的词
 * @param {string} direction en_to_cn | cn_to_en
 */
export function generateChoice(allWords, selected, direction) {
  const questions = [];
  for (const word of selected) {
    const distractors = allWords.filter((w) => w.word !== word.word);
    const chosen = sample(distractors, Math.min(3, distractors.length));
    let questionText, correctAnswer, options;
    if (direction === 'en_to_cn') {
      questionText = word.word;
      correctAnswer = word.meaning;
      options = [word.meaning, ...chosen.map((w) => w.meaning)];
    } else {
      questionText = word.meaning;
      correctAnswer = word.word;
      options = [word.word, ...chosen.map((w) => w.word)];
    }
    questions.push({
      type: 'choice',
      word: word.word,
      question: questionText,
      options: shuffle(options),
      correct_answer: correctAnswer,
    });
  }
  return questions;
}

/** 生成填空题 */
export function generateFill(selected, direction) {
  return selected.map((word) => ({
    type: 'fill',
    word: word.word,
    question:
      direction === 'en_to_cn'
        ? `写出「${word.word}」的中文意思`
        : `写出「${word.meaning}」对应的英文单词`,
    correct_answer: direction === 'en_to_cn' ? word.meaning : word.word,
  }));
}

/** 生成配对题 */
export function generateMatch(selected, direction) {
  const pairs = selected.map((word) => ({
    left: direction === 'en_to_cn' ? word.word : word.meaning,
    right: direction === 'en_to_cn' ? word.meaning : word.word,
    word: word.word,
  }));
  const rights = shuffle(pairs.map((p) => p.right));
  pairs.forEach((p, i) => (p.shuffled_right = rights[i]));
  return [{ type: 'match', pairs }];
}

/**
 * 判分（与老站 grade_answers 一致）
 * @param {string} quizType choice|fill|match
 * @param {string} direction
 * @param {Array} answers [{ word, answer }]
 * @param {Map} wordsMap word → 词条
 */
export function gradeAnswers(quizType, direction, answers, wordsMap) {
  let correct = 0;
  let wrong = 0;
  const results = [];
  for (const ans of answers) {
    const word = wordsMap.get(ans.word);
    if (!word) {
      results.push({ word: ans.word, user_answer: ans.answer, correct_answer: '', is_correct: false });
      wrong++;
      continue;
    }
    const correctAnswer = direction === 'en_to_cn' ? word.meaning : word.word;
    const isCorrect =
      quizType === 'fill'
        ? String(ans.answer || '').trim().toLowerCase() === correctAnswer.toLowerCase()
        : ans.answer === correctAnswer;
    if (isCorrect) correct++;
    else wrong++;
    results.push({
      word: word.word,
      user_answer: ans.answer,
      correct_answer: correctAnswer,
      is_correct: isCorrect,
    });
  }
  return { correct, wrong, results };
}
