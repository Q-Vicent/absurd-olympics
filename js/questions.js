// 读取题库并为每轮随机抽出三道不同的题。
export async function loadQuestions() {
  if (location.protocol === 'file:') throw new Error('请通过本地静态服务打开。启动方法见 README.md。');
  const response = await fetch(new URL('../data/questions.json', import.meta.url));
  if (!response.ok) throw new Error('题库没有加载成功，请刷新页面重试。');
  return response.json();
}

export function drawQuestions(pool, count = 3) {
  const shuffled = [...pool];
  // 从尾部向前洗牌，每道题在一轮内只会出现一次。
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, count);
}
