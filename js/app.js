// 页面总控：今日两难、按或不按、揭晓百分比、复制分享。
import { loadQuestions, pickQuestion } from './questions.js';
import * as store from './store.js';

const escapeHtml = text => String(text ?? '').replace(/[&<>"']/gu, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

// 分享地址 = 当前站点根目录；上线后想固定成正式域名，只改这一行。
const SHARE_URL = new URL('./', location.href).href;

const app = document.querySelector('#app');
let pool = [];
let question = null;
let day = '';

async function boot() {
  try {
    pool = await loadQuestions();
    day = store.dayKey();
    question = pickQuestion(pool, new Date());
    render();
  } catch (error) {
    app.innerHTML = `<section class="today-card"><h1>加载失败</h1><p class="error">${escapeHtml(error.message)}</p><button class="button" id="retry" type="button">重试</button></section>`;
    app.querySelector('#retry').addEventListener('click', () => location.reload());
  }
}

function render() {
  app.innerHTML = `
    <section class="today-card" id="today">
      <div class="today-top"><span class="eyebrow">今日一题 · ${day}</span></div>
      <h1 class="page-title">${escapeHtml(question.title)}</h1>
      <p class="question">${escapeHtml(question.prompt)}</p>
      <div id="answer-area"></div>
    </section>
    <section class="board-card" id="board-card" aria-labelledby="board-title"></section>
    <p class="small footnote">题目为虚构处境。票数含示例数据和你这一票，全网统计要等接上后端。</p>`;

  showToday();
  renderBoard();
}

// 今日一题：投完立刻揭晓百分比。
function showToday() {
  const area = app.querySelector('#answer-area');
  const pick = store.getPick(question.id);
  if (!pick) {
    area.innerHTML = `<div class="vote-actions">
      <button class="button button-primary vote" id="vote-yes" type="button">按</button>
      <button class="button vote" id="vote-no" type="button">不按</button>
    </div>`;
    area.querySelector('#vote-yes').addEventListener('click', () => cast('yes'));
    area.querySelector('#vote-no').addEventListener('click', () => cast('no'));
    return;
  }

  const tally = store.getTally(question);
  const side = pick === 'yes' ? '按' : '不按';
  const mine = pick === 'yes' ? tally.yesPercent : tally.noPercent;

  area.innerHTML = `<div class="result-card">
    <p class="comment-main">${mine}% 的人和你一样选了「${side}」</p>
    ${barsHtml(tally)}
    <p id="share-status" class="small" role="status"></p>
    <textarea class="input" id="share-value" rows="3" readonly aria-label="手动复制内容" hidden></textarea>
    <div class="form-actions">
      <button class="button button-primary" id="copy-text" type="button">复制分享文案</button>
      <button class="button" id="again" type="button">重新选择</button>
    </div>
  </div>`;

  area.querySelector('#again').addEventListener('click', () => cast(null));
  bindShare(area, pick, tally, side);
}

function barsHtml(tally) {
  return `<div class="bars" role="img" aria-label="按 ${tally.yesPercent}%，不按 ${tally.noPercent}%">
      <div class="bar-row"><span class="bar-name">按</span><span class="bar-track"><span class="bar-fill" style="width:${tally.yesPercent}%"></span></span><span class="bar-num">${tally.yesPercent}%</span></div>
      <div class="bar-row"><span class="bar-name">不按</span><span class="bar-track"><span class="bar-fill alt" style="width:${tally.noPercent}%"></span></span><span class="bar-num">${tally.noPercent}%</span></div>
    </div>`;
}

function cast(choice) {
  store.submitPick(question.id, choice);
  render();
  const target = choice ? app.querySelector('#copy-text') : app.querySelector('#vote-yes');
  target?.focus({ preventScroll: true });
}

async function copy(value) {
  try { await navigator.clipboard.writeText(value); return true; }
  catch {
    const helper = document.createElement('textarea');
    helper.value = value;
    helper.style.position = 'fixed';
    helper.style.opacity = '0';
    document.body.append(helper);
    helper.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    helper.remove();
    return ok;
  }
}

function bindShare(area, pick, tally, side) {
  const status = area.querySelector('#share-status');
  const shareValue = area.querySelector('#share-value');

  area.querySelector('#copy-text').addEventListener('click', async () => {
    const mine = pick === 'yes' ? tally.yesPercent : tally.noPercent;
    const message = `「${question.title}」我选了${side}，${mine}% 的人和我一样。你会按吗？${SHARE_URL}`;
    if (await copy(message)) {
      shareValue.hidden = true;
      status.textContent = '文案已复制，去发给你的朋友。';
      store.bumpClick('copy', day);
      return;
    }
    shareValue.value = message;
    shareValue.hidden = false;
    shareValue.focus();
    shareValue.select();
    status.textContent = '可以长按或选中内容手动复制。';
  });
}

// 榜单：只看，不操作。按参与人数排。
function renderBoard() {
  const card = app.querySelector('#board-card');
  const rows = pool
    .map(item => ({ item, tally: store.getTally(item) }))
    .sort((a, b) => b.tally.total - a.tally.total);

  card.innerHTML = `<h2 id="board-title">往期两难</h2>
    <ol class="entries">${rows.map(({ item, tally }) => `<li class="entry">
      <div class="entry-line"><strong>${escapeHtml(item.title)}</strong><span class="score">${tally.total} 人</span></div>
      ${barsHtml(tally)}
    </li>`).join('')}</ol>`;
}

boot();
