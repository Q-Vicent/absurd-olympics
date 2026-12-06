// 唯一允许读写本地数据的文件：交卷、反应、点击统计都只在这里碰 localStorage。
const NS = 'olympics:v1:';
export const REACTIONS = ['笑死', '封神', '求生欲满分'];
let seeds = [];

export async function init() {
  const response = await fetch(new URL('../data/seed-answers.json', import.meta.url));
  if (!response.ok) throw new Error('示例榜单加载失败，请刷新重试。');
  seeds = await response.json();
}

export function dayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function prevDayKey(day = dayKey()) {
  const [y, m, d] = day.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d - 1));
}

const storageKey = day => NS + day;

function read(day) {
  try { return JSON.parse(localStorage.getItem(storageKey(day))) || {}; }
  catch { return {}; }
}

function write(day, data) {
  try { localStorage.setItem(storageKey(day), JSON.stringify(data)); }
  catch { /* 隐私模式下写不进去时，页面仍可继续玩 */ }
}

export function getSession(day = dayKey()) { return read(day); }
export function submitAnswer(entry, day = dayKey()) { const data = read(day); data.mine = entry; write(day, data); }
export function clearMine(day = dayKey()) { const data = read(day); delete data.mine; write(day, data); }

// 示例答案 + 本人答案；不上榜的答案不会出现在榜单里。
export function getAnswerEntries(questionId, day = dayKey()) {
  const data = read(day);
  const list = seeds.filter(item => item.questionId === questionId).map(item => ({ ...item, isSeed: true, isMine: false }));
  const mine = data.mine;
  if (mine && !mine.abstain && mine.listed !== false) list.push({ ...mine, isSeed: false, isMine: true });
  return list.map(item => {
    const toggles = (data.myReactions && data.myReactions[item.id]) || {};
    const base = item.base || {};
    const reactions = {};
    REACTIONS.forEach(type => { reactions[type] = (base[type] || 0) + (toggles[type] ? 1 : 0); });
    return { ...item, reactions };
  });
}

export function toggleReaction(id, type, day = dayKey()) {
  if (!REACTIONS.includes(type)) return;
  const data = read(day);
  data.myReactions = data.myReactions || {};
  const row = data.myReactions[id] || {};
  if (row[type]) delete row[type]; else row[type] = true;
  if (Object.keys(row).length) data.myReactions[id] = row; else delete data.myReactions[id];
  write(day, data);
}

export function myReactions(id, day = dayKey()) {
  const data = read(day);
  return (data.myReactions && data.myReactions[id]) || {};
}

export function bumpClick(kind, day = dayKey()) {
  const data = read(day);
  data.clicks = data.clicks || {};
  data.clicks[kind] = (data.clicks[kind] || 0) + 1;
  write(day, data);
}

export function getStats(day = dayKey()) { return read(day).clicks || {}; }

// 22:00 自动开奖；演示开关只影响这台设备。
export function isRevealed(day = dayKey()) {
  if (localStorage.getItem(NS + 'demo') === '1') return true;
  return new Date().getHours() >= 22;
}

export function setDemoReveal(on) { localStorage.setItem(NS + 'demo', on ? '1' : '0'); }

export function getAuthor(day) { return read(day).author || null; }
export function setAuthor(day, author) { const data = read(day); data.author = author; write(day, data); }
