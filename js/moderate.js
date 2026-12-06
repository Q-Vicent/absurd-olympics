// 输入拦截：网址、手机号、微信号、QQ 号和敏感词。昵称也走这里。
const url = /(?:(?:https?|ftp)\s*[:：]|\/\/|(?:[a-z0-9-]+\s*\.\s*)+(?:[a-z]{2,63}\b|xn--[a-z0-9-]+\b|中国|网址)|mailto\s*:|[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,})/iu;
const phone = /(?:^|[^\d])(?:\+?86[\s-]*)?1[3-9](?:[\s.-]*\d){9}(?!\d)/u;
const account = /(?:微\s*信|加\s*(?:我\s*)?[微v]|v\s*[x信]|w\s*x|wechat|q\s*q|扣扣|企鹅号)\s*(?:号|id|联系|是|为|[:：=，,\s])*\s*[a-z0-9_][a-z0-9_.-]*/iu;
const bareAccount = /^(?:(?:[a-z][a-z0-9_-]{5,19})|[1-9]\d{4,11})$/iu;

export const ANSWER_LIMIT = 40;
export const NICKNAME_LIMIT = 8;
export const countChars = text => Array.from(String(text ?? '')).length;

const normalized = text => String(text).normalize('NFKC').replace(/[\u3002\uff61]/gu, '.').replace(/\p{Cf}/gu, '');

// 联系方式拦截，答案和昵称共用。
export function contactError(text) {
  const value = normalized(text);
  if (url.test(value)) return '不能放网址或邮箱。';
  if (phone.test(value)) return '不能放手机号。';
  if (account.test(value) || bareAccount.test(value.trim())) return '不能放微信号或 QQ 号。';
  return '';
}

// 敏感词库从本地 JSON 读入，方便以后加词。
export async function loadBannedWords() {
  const response = await fetch(new URL('../data/banned-words.json', import.meta.url));
  if (!response.ok) throw new Error('敏感词库加载失败，请刷新重试。');
  const data = await response.json();
  return Array.isArray(data.words) ? data.words : [];
}

function bannedHit(text, banned) {
  const value = String(text);
  return (banned || []).find(word => word && value.includes(word)) || '';
}

export function answerError(text, banned = []) {
  const value = String(text ?? '').trim();
  if (!value || !/[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(normalized(value))) return '请写一句答案。';
  if (countChars(value) > ANSWER_LIMIT) return '答案最多 40 字，请改短一点。';
  const contact = contactError(value);
  if (contact) return `答案里${contact}`;
  const hit = bannedHit(value, banned);
  if (hit) return `这句话里有不适合上墙的词（${hit}），换一句吧。`;
  return '';
}

export function nicknameError(name, banned = []) {
  const value = String(name ?? '').trim();
  if (!value) return '请输入昵称。';
  if (countChars(value) > NICKNAME_LIMIT) return '昵称最多 8 字。';
  const contact = contactError(value);
  if (contact) return `昵称里${contact}`;
  const hit = bannedHit(value, banned);
  if (hit) return `昵称里有不适合上墙的词（${hit}），换一个吧。`;
  return '';
}
