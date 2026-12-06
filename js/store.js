// 唯一允许读写本地数据的文件：交卷、反应、点击统计都只在这里碰 localStorage。
const NS = 'olympics:v1:';
export const REACTIONS = ['笑死', '封神', '求生欲满分'];
const dateFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit'
});
const hourFormat = new Intl.DateTimeFormat('en', { timeZone: 'Asia/Shanghai', hour: 'numeric', hourCycle: 'h23' });
const memory = new Map();
const drafts = new Map();
let seeds = [];

export async function init() {
  const response = await fetch(new URL('../data/seed-answers.json', import.meta.url));
  if (!response.ok) throw new Error('示例榜单加载失败，请刷新重试。');
  seeds = await response.json();
}

export function dayKey(date = new Date()) {
  const parts = dateFormat.formatToParts(date);
  return ['year', 'month', 'day'].map(type => parts.find(part => part.type === type).value).join('-');
}

export function prevDayKey(day = dayKey()) {
  return dayKey(new Date(Date.parse(day) - 86_400_000));
}

const storageKey = day => NS + day;

function read(day) {
  try { return JSON.parse(memory.get(day) ?? localStorage.getItem(storageKey(day))) || {}; }
  catch { return {}; }
}

function write(day, data) {
  const value = JSON.stringify(data);
  try {
    localStorage.setItem(storageKey(day), value);
    memory.delete(day);
  } catch {
    // 浏览器禁用存储时，本次打开的页面仍可正常作答。
    memory.set(day, value);
  }
}

export function getSession(day = dayKey()) { return read(day); }
export function submitAnswer(entry, day = dayKey()) {
  const data = read(day);
  data.mine = entry;
  write(day, data);
  saveDraft(null, day);
}

export function clearMine(day = dayKey()) {
  const data = read(day);
  if (data.mine?.id && data.myReactions) delete data.myReactions[data.mine.id];
  delete data.mine;
  write(day, data);
}

// 投票按题目编号记录，这样往期题目也能投，排行榜才知道你投过哪些。
const PICK_KEY = NS + 'picks';

function readPicks() {
  try { return JSON.parse(memory.get(PICK_KEY) ?? localStorage.getItem(PICK_KEY)) || {}; }
  catch { return {}; }
}

function writePicks(picks) {
  const value = JSON.stringify(picks);
  try {
    localStorage.setItem(PICK_KEY, value);
    memory.delete(PICK_KEY);
  } catch {
    memory.set(PICK_KEY, value);
  }
}

// choice 传 'yes' 或 'no'；传 null 表示撤销这一题的选择。
export function submitPick(questionId, choice) {
  const picks = readPicks();
  if (choice === 'yes' || choice === 'no') picks[questionId] = choice;
  else delete picks[questionId];
  writePicks(picks);
}

export function getPick(questionId) { return readPicks()[questionId] || null; }

export function getAllPicks() { return readPicks(); }

// 全网计数以后接后端；现在 = 题库里的示例数 + 本机这一票。
export function getTally(question) {
  const seed = question?.seed || {};
  const pick = getPick(question?.id);
  const yes = (seed.yes || 0) + (pick === 'yes' ? 1 : 0);
  const no = (seed.no || 0) + (pick === 'no' ? 1 : 0);
  const total = yes + no;
  const yesPercent = total ? Math.round((yes / total) * 100) : 0;
  return { yes, no, total, yesPercent, noPercent: total ? 100 - yesPercent : 0, pick };
}

export function getDraft(day = dayKey()) {
  if (drafts.has(day)) return drafts.get(day);
  try { return JSON.parse(sessionStorage.getItem(`${NS}draft:${day}`)); }
  catch { return null; }
}

export function saveDraft(draft, day = dayKey()) {
  const key = `${NS}draft:${day}`;
  try {
    if (draft) sessionStorage.setItem(key, JSON.stringify(draft));
    else sessionStorage.removeItem(key);
    drafts.delete(day);
  } catch {
    drafts.set(day, draft);
  }
}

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

// 用北京时间决定开奖，演示只提前打开当天的榜单。
export function isRevealed(day = dayKey(), now = new Date()) {
  const today = dayKey(now);
  return day < today || (day === today && (read(day).demo === true || Number(hourFormat.format(now)) >= 22));
}

export function setDemoReveal(on, day = dayKey()) {
  const data = read(day);
  data.demo = on;
  write(day, data);
}
