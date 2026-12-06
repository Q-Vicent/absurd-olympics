// 读题库，并按北京日期选今天唯一的一道题。
import { dayKey } from './store.js';

export async function loadQuestions() {
  if (location.protocol === 'file:') throw new Error('请通过本地静态服务打开，启动方法见 README.md。');
  const response = await fetch(new URL('../data/questions.json', import.meta.url));
  if (!response.ok) throw new Error('题库没有加载成功，请刷新页面重试。');
  const list = await response.json();
  if (!Array.isArray(list) || !list.length) throw new Error('题库是空的。');
  return list;
}

// 同一天所有人拿到同一题；换一天自动切下一题。
export function pickQuestion(pool, date = new Date()) {
  const dayNumber = Math.floor(Date.parse(dayKey(date)) / 86_400_000);
  return pool[((dayNumber % pool.length) + pool.length) % pool.length];
}
