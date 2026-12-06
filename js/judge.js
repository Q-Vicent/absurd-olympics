// 检查答案，模拟裁判打分，并按方案公式计算总分和奖牌。
const url = /(?:(?:https?|ftp)\s*[:：]|\/\/|(?:[a-z0-9-]+\s*\.\s*)+(?:[a-z]{2,63}\b|xn--[a-z0-9-]+\b|中国|网址)|mailto\s*:|[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,})/iu;
const phone = /(?:^|[^\d])(?:\+?86[\s-]*)?1[3-9](?:[\s.-]*\d){9}(?!\d)/u;
const account = /(?:微\s*信|加\s*(?:我\s*)?[微v]|v\s*[x信]|w\s*x|wechat|q\s*q|扣扣|企鹅号)\s*(?:号|id|联系|是|为|[:：=，,\s])*\s*[a-z0-9_][a-z0-9_.-]*/iu;
const bareAccount = /^(?:(?:[a-z][a-z0-9_-]{5,19})|[1-9]\d{4,11})$/iu;

export const ANSWER_LIMIT = 40;
export const PERSONAS = ['严厉', '佛系', '爱哭', '话痨'];
export const countChars = text => Array.from(text).length;

function normalizedInput(text) {
  return text.normalize('NFKC').replace(/[\u3002\uff61]/gu, '.').replace(/[\p{Cf}]/gu, '');
}

export function cleanAnswer(text) {
  return text.trim().replace(/[\r\n]+/gu, ' ');
}

// 空白和联系方式先拦截，合规答案才会交给裁判。
export function answerError(text) {
  const normalized = normalizedInput(text);
  if (!text || !/[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(normalized)) return '请写一句答案。';
  if (countChars(text) > ANSWER_LIMIT) return '答案最多 40 字，请改短一点。';
  if (url.test(normalized)) return '答案里不能放网址或邮箱。';
  if (phone.test(normalized)) return '答案里不能放手机号。';
  if (account.test(normalized) || bareAccount.test(normalized)) return '答案里不能放微信号或 QQ 号。';
  return '';
}

const styles = {
  严厉: ['理由勉强过线，下一题别松劲。', '解释成立，这次给你留个领奖位。', '我记下了，这份脑洞确实值得领奖。'],
  佛系: ['也行吧，心态稳住就好。', '也挺机灵，奖状顺手拿一下。', '有点意思，云淡风轻地拿个奖吧。'],
  爱哭: ['呜，这一轮的勇气我看见了。', '有点被机智感动了，给你纸巾和奖状。', '怎么这么好笑，我的纸巾也要上场了。'],
  话痨: ['理由交代清楚了，下次记得加个转折。', '这句有铺垫还有收尾，颁奖时记得挥手。', '这个转折够我复述三遍，先上台领奖！']
};

export function judgeAnswer(answer, question, persona) {
  const text = cleanAnswer(answer);
  if (answerError(text)) return { safe: false, absurd: 1, polite: 1, survive: 1, award: '', comment: '' };
  // 去掉空格和标点，用每个字符算出固定数值。同一答案每次都会得到同一个数值。
  const key = normalizedInput(text).toLowerCase().replace(/[\p{P}\s]/gu, '');
  let seed = 0;
  for (const character of key) seed = (Math.imul(seed, 31) + character.codePointAt(0)) >>> 0;
  const length = countChars(key);
  const creative = /时空|宇宙|月亮|猫|风|开会|进度条|仪式|进化|冠军|灵魂|起飞|签|星球|跑道|接力/u.test(key);
  const courteous = /谢谢|对不起|麻烦|请|您|抱歉|祝|各位|老师|尊重|借过/u.test(key);
  const rude = /闭嘴|滚开|笨蛋|蠢/u.test(key);
  const tactful = /先|下次|帮|负责|补|让|大家|申请|建议|需要|请|谢谢|一起/u.test(key);
  const absurd = Math.min(5, 1 + Number(length >= 10) + 2 * Number(creative) + seed % 2);
  const polite = rude ? 1 : courteous ? 5 : 3 + Number(length >= 15);
  const survive = Math.min(5, 1 + Number(length >= 8) + 2 * Number(tactful) + ((seed >>> 8) % 2));
  const points = weightedPoints({ absurd, polite, survive });
  const comment = (styles[persona] ?? styles.佛系)[points >= 42 ? 2 : points >= 32 ? 1 : 0];
  return { safe: true, absurd, polite, survive, award: question.award, comment };
}

// 用整数十分位加权，比较奖牌门槛时不会受小数计算误差影响。
export function weightedPoints({ absurd, polite, survive }) {
  return 4 * absurd + 3 * polite + 3 * survive;
}

export function medalFor(points) {
  if (points >= 42) return '金牌';
  if (points >= 36) return '银牌';
  if (points >= 30) return '铜牌';
  return '参与勇气奖';
}

export function summarize(answers) {
  const scored = answers.filter(entry => entry.verdict);
  const total = scored.reduce((sum, entry) => sum + weightedPoints(entry.verdict), 0);
  const average = scored.length ? total / scored.length : null;
  const best = scored.reduce((winner, entry) => !winner || weightedPoints(entry.verdict) > weightedPoints(winner.verdict) ? entry : winner, null);
  return { score: average === null ? null : average / 10, medal: medalFor(average ?? 0), award: best?.verdict.award ?? '最佳观赛勇气奖' };
}
