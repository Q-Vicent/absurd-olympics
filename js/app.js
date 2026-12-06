// 页面总控：今日一题按或不按、两难排行榜、复制分享。
import { loadQuestions, pickQuestion } from './questions.js';
import * as store from './store.js';
import { escapeHtml } from './board.js';
import { SHARE_URL } from './certificate.js';

const app = document.querySelector('#app');
let pool = [];
let question = null;
let day = '';
let boardMode = 'hot';
let openId = null;

async function boot() {
  try {
    pool = await loadQuestions();
    day = store.dayKey();
    question = pickQuestion(pool, new Date());
    render();
  } catch (error) {
    app.innerHTML = `<section class="surface"><h1>加载失败</h1><p class="error">${escapeHtml(error.message)}</p><button class="button" id="retry" type="button">重试</button></section>`;
    app.querySelector('#retry').addEventListener('click', () => location.reload());
  }
}

function render() {
  app.innerHTML = `
    <section class="howto" aria-label="怎么玩">
      <ol>
        <li><strong>每天一个两难</strong><span>看完只有两个选择：按，或者不按。</span></li>
        <li><strong>选完立刻揭晓</strong><span>看百分之多少的人和你选了同一边。</span></li>
        <li><strong>排行榜能翻旧题</strong><span>按热度或按"最想按"排，没投过的也能补投。</span></li>
      </ol>
    </section>
    <section class="today-card" id="today">
      <div class="today-top"><span class="eyebrow">今日一题 · ${day}</span><span class="pill">不登录</span></div>
      <h1 class="page-title">${escapeHtml(question.title)}</h1>
      <p class="question">${escapeHtml(question.prompt)}</p>
      <div id="answer-area"></div>
    </section>
    <section class="board-card" id="board-card" aria-labelledby="board-title"></section>
    <p class="small footnote">题目均为虚构的两难处境。现在票数是示例数据加你这一票，全网统计要等接上后端。</p>`;

  showToday();
  renderBoard();
}

// 今日一题：投完立刻揭晓百分比。
function showToday() {
  const area = app.querySelector('#answer-area');
  const pick = store.getPick(question.id);
  if (!pick) {
    area.innerHTML = `<p class="small label">你会按吗？</p>
      <div class="vote-actions">
        <button class="button button-primary vote" id="vote-yes" type="button">按</button>
        <button class="button vote" id="vote-no" type="button">不按</button>
      </div>`;
    area.querySelector('#vote-yes').addEventListener('click', () => cast(question.id, 'yes'));
    area.querySelector('#vote-no').addEventListener('click', () => cast(question.id, 'no'));
    return;
  }

  const tally = store.getTally(question);
  const side = pick === 'yes' ? '按' : '不按';
  const mine = pick === 'yes' ? tally.yesPercent : tally.noPercent;
  const majority = tally.yesPercent === tally.noPercent ? '' : (pick === 'yes' ? tally.yesPercent > tally.noPercent : tally.noPercent > tally.yesPercent) ? '你和多数人站在一边。' : '你和多数人站在两边。';

  area.innerHTML = `<div class="result-card">
    <h2 id="result-title" tabindex="-1">你选了「${side}」</h2>
    <p class="comment-main">${mine}% 的人和你一样</p>
    <p class="rank">${majority}共 ${tally.total} 人参与（含示例数据）。</p>
    ${barsHtml(tally)}
    ${reasonsHtml(question, pick)}
    <p id="share-status" class="small" role="status"></p>
    <textarea class="input" id="share-value" rows="3" readonly aria-label="手动复制内容" hidden></textarea>
    <div class="form-actions">
      <button class="button button-primary" id="copy-text" type="button">复制分享文案</button>
      <button class="button" id="copy-link" type="button">复制链接</button>
    </div>
    <div class="form-actions"><button class="button" id="again" type="button">重新选择</button></div>
  </div>`;

  area.querySelector('#again').addEventListener('click', () => cast(question.id, null));
  bindShare(area, pick, tally, side);
}

function barsHtml(tally) {
  return `<div class="bars" role="img" aria-label="按 ${tally.yesPercent}%，不按 ${tally.noPercent}%">
      <div class="bar-row"><span class="bar-name">按</span><span class="bar-track"><span class="bar-fill" style="width:${tally.yesPercent}%"></span></span><span class="bar-num">${tally.yesPercent}%</span></div>
      <div class="bar-row"><span class="bar-name">不按</span><span class="bar-track"><span class="bar-fill alt" style="width:${tally.noPercent}%"></span></span><span class="bar-num">${tally.noPercent}%</span></div>
    </div>`;
}

// 别人为什么这么选（示例数据）。先显示和你同边的，再显示另一边的。
function reasonsHtml(item, pick) {
  const list = item.reasons || [];
  if (!list.length) return '';
  const ordered = [...list].sort((a, b) => (b.side === pick ? 1 : 0) - (a.side === pick ? 1 : 0));
  return `<div class="reasons">
      <p class="small label">别人怎么想<span class="badge">示例</span></p>
      <ul class="reason-list">${ordered.map(row => `<li class="reason ${row.side === pick ? 'same' : ''}">
        <span class="reason-side">${row.side === 'yes' ? '按' : '不按'}</span>
        <span class="reason-text">${escapeHtml(row.text)}</span>
      </li>`).join('')}</ul>
    </div>`;
}

function cast(questionId, choice) {
  store.submitPick(questionId, choice);
  render();
  const focusTarget = choice ? app.querySelector('#result-title') : app.querySelector('#vote-yes');
  focusTarget?.focus({ preventScroll: true });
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

  async function share(value, kind, success) {
    if (await copy(value)) {
      shareValue.hidden = true;
      status.textContent = success;
      store.bumpClick(kind, day);
      return;
    }
    shareValue.value = value;
    shareValue.hidden = false;
    shareValue.focus();
    shareValue.select();
    status.textContent = '可以长按或选中内容手动复制。';
  }

  area.querySelector('#copy-text').addEventListener('click', () => {
    const mine = pick === 'yes' ? tally.yesPercent : tally.noPercent;
    const message = `「${question.title}」我选了${side}，${mine}% 的人和我一样。你会按吗？${SHARE_URL}`;
    share(message, 'copy', '分享文案已复制。');
  });
  area.querySelector('#copy-link').addEventListener('click', () => {
    share(SHARE_URL, 'link', '链接已复制。');
  });
}

// 排行榜：把所有两难题按热度或"想按比例"排序，点开就能补投。
function renderBoard() {
  const card = app.querySelector('#board-card');
  const rows = pool.map(item => ({ item, tally: store.getTally(item) }));
  const sorted = [...rows].sort((a, b) => {
    if (boardMode === 'yes') return b.tally.yesPercent - a.tally.yesPercent || b.tally.total - a.tally.total;
    return b.tally.total - a.tally.total || b.tally.yesPercent - a.tally.yesPercent;
  });
  const picks = Object.keys(store.getAllPicks()).length;

  card.innerHTML = `<div class="board-head"><h2 id="board-title">两难排行榜</h2><span class="pill">已投 ${picks} / ${pool.length} 题</span></div>
    <div class="tabs" role="group" aria-label="排序方式">
      <button type="button" class="tab" data-mode="hot" aria-pressed="${boardMode === 'hot'}">最多人投</button>
      <button type="button" class="tab" data-mode="yes" aria-pressed="${boardMode === 'yes'}">最想按</button>
    </div>
    <ol class="entries">${sorted.map((row, index) => {
      const { item, tally } = row;
      const isToday = item.id === question.id;
      const open = openId === item.id;
      const pick = tally.pick;
      return `<li class="entry ${pick ? 'mine' : ''}">
        <button type="button" class="entry-head" data-id="${escapeHtml(item.id)}" aria-expanded="${open}">
          <span class="rank">${String(index + 1).padStart(2, '0')}</span>
          <strong>${escapeHtml(item.title)}</strong>
          ${isToday ? '<span class="badge mine-badge">今日</span>' : ''}
          ${pick ? `<span class="badge">你选了${pick === 'yes' ? '按' : '不按'}</span>` : ''}
          <span class="score">${tally.total} 人</span>
        </button>
        ${open ? `<div class="entry-body">
          <p class="entry-text">${escapeHtml(item.prompt)}</p>
          ${barsHtml(tally)}
          ${reasonsHtml(item, pick)}
          <div class="vote-actions small-vote">
            <button type="button" class="button ${pick === 'yes' ? 'button-primary' : ''}" data-pick="yes" data-id="${escapeHtml(item.id)}">按${pick === 'yes' ? ' ✓' : ''}</button>
            <button type="button" class="button ${pick === 'no' ? 'button-primary' : ''}" data-pick="no" data-id="${escapeHtml(item.id)}">不按${pick === 'no' ? ' ✓' : ''}</button>
          </div>
        </div>` : ''}
      </li>`;
    }).join('')}</ol>
    <p class="teaser">点标题展开题目，可以直接补投。票数含示例数据和你自己的选择。</p>`;

  card.querySelectorAll('.tab').forEach(button => button.addEventListener('click', () => {
    boardMode = button.dataset.mode;
    renderBoard();
    card.querySelector(`[data-mode="${boardMode}"]`).focus({ preventScroll: true });
  }));

  card.querySelectorAll('.entry-head').forEach(button => button.addEventListener('click', () => {
    openId = openId === button.dataset.id ? null : button.dataset.id;
    renderBoard();
    card.querySelector(`.entry-head[data-id="${button.dataset.id}"]`)?.focus({ preventScroll: true });
  }));

  card.querySelectorAll('[data-pick]').forEach(button => button.addEventListener('click', () => {
    store.submitPick(button.dataset.id, button.dataset.pick);
    renderBoard();
  }));
}

boot();

