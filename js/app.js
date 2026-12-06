// 页面总控：今日一题、按或不按、揭晓百分比、复制分享。
import { loadQuestions, pickQuestion } from './questions.js';
import * as store from './store.js';
import { escapeHtml } from './board.js';
import { SHARE_URL } from './certificate.js';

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
    app.innerHTML = `<section class="surface"><h1>加载失败</h1><p class="error">${escapeHtml(error.message)}</p><button class="button" id="retry" type="button">重试</button></section>`;
    app.querySelector('#retry').addEventListener('click', () => location.reload());
  }
}

function render() {
  const vote = store.getVote(day);
  app.innerHTML = `
    <section class="howto" aria-label="怎么玩">
      <ol>
        <li><strong>每天一个两难</strong><span>看完只有两个选择：按，或者不按。</span></li>
        <li><strong>选完立刻揭晓</strong><span>看百分之多少的人和你选了同一边。</span></li>
        <li><strong>复制去分享</strong><span>复制文案和链接，发给朋友让他们也来选。</span></li>
      </ol>
    </section>
    <section class="today-card" id="today">
      <div class="today-top"><span class="eyebrow">今日一题 · ${day}</span><span class="pill">不登录</span></div>
      <h1 class="page-title">${escapeHtml(question.title)}</h1>
      <p class="question">${escapeHtml(question.prompt)}</p>
      <div id="answer-area"></div>
    </section>
    <section class="board-card" id="board-card" aria-labelledby="board-title"></section>
    <p class="small footnote">题目均为虚构的两难处境。现在百分比是示例数据加你这一票，全网统计要等接上后端。</p>`;

  if (vote) showResult(vote);
  else showButtons();
  renderBoardCard();
}

function showButtons() {
  const area = app.querySelector('#answer-area');
  area.innerHTML = `<p class="small label">你会按吗？</p>
    <div class="vote-actions">
      <button class="button button-primary vote" id="vote-yes" type="button">按</button>
      <button class="button vote" id="vote-no" type="button">不按</button>
    </div>`;
  area.querySelector('#vote-yes').addEventListener('click', () => cast('yes'));
  area.querySelector('#vote-no').addEventListener('click', () => cast('no'));
}

function cast(choice) {
  if (store.dayKey() !== day) { location.reload(); return; }
  store.submitVote(choice, day);
  render();
  app.querySelector('#result-title')?.focus({ preventScroll: true });
}

function showResult(choice) {
  const area = app.querySelector('#answer-area');
  const tally = store.getTally(question, day);
  const mine = choice === 'yes' ? tally.yesPercent : tally.noPercent;
  const side = choice === 'yes' ? '按' : '不按';
  const majority = tally.yesPercent === tally.noPercent ? '' : (choice === 'yes' ? tally.yesPercent > tally.noPercent : tally.noPercent > tally.yesPercent) ? '你和多数人站在一边。' : '你和多数人站在两边。';

  area.innerHTML = `<div class="result-card">
    <h2 id="result-title" tabindex="-1">你选了「${side}」</h2>
    <p class="comment-main">${mine}% 的人和你一样</p>
    <p class="rank">${majority}共 ${tally.total} 人参与（含示例数据）。</p>
    <div class="bars" role="img" aria-label="按 ${tally.yesPercent}%，不按 ${tally.noPercent}%">
      <div class="bar-row"><span class="bar-name">按</span><span class="bar-track"><span class="bar-fill" style="width:${tally.yesPercent}%"></span></span><span class="bar-num">${tally.yesPercent}%</span></div>
      <div class="bar-row"><span class="bar-name">不按</span><span class="bar-track"><span class="bar-fill alt" style="width:${tally.noPercent}%"></span></span><span class="bar-num">${tally.noPercent}%</span></div>
    </div>
    <p id="share-status" class="small" role="status"></p>
    <textarea class="input" id="share-value" rows="3" readonly aria-label="手动复制内容" hidden></textarea>
    <div class="form-actions">
      <button class="button button-primary" id="copy-text" type="button">复制分享文案</button>
      <button class="button" id="copy-link" type="button">复制链接</button>
    </div>
    <div class="form-actions"><button class="button" id="again" type="button">重新选择</button></div>
  </div>`;

  area.querySelector('#again').addEventListener('click', () => {
    store.submitVote(null, day);
    render();
    app.querySelector('#vote-yes')?.focus({ preventScroll: true });
  });
  bindShare(area, choice, tally, side);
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

function bindShare(area, choice, tally, side) {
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
    const message = `「${question.title}」我选了${side}，${choice === 'yes' ? tally.yesPercent : tally.noPercent}% 的人和我一样。你会按吗？${SHARE_URL}`;
    share(message, 'copy', '分享文案已复制。');
  });
  area.querySelector('#copy-link').addEventListener('click', () => {
    share(SHARE_URL, 'link', '链接已复制。');
  });
}

function renderBoardCard() {
  const card = app.querySelector('#board-card');
  const vote = store.getVote(day);
  const tally = store.getTally(question, day);
  card.innerHTML = `<div class="board-head"><h2 id="board-title">今日两栏</h2><span class="pill">共 ${tally.total} 人</span></div>
    <div class="split">
      <div class="split-col ${vote === 'yes' ? 'mine' : ''}">
        <h3>按</h3><p class="split-num">${tally.yesPercent}%</p><p class="small">${tally.yes} 人${vote === 'yes' ? ' · 含你' : ''}</p>
      </div>
      <div class="split-col ${vote === 'no' ? 'mine' : ''}">
        <h3>不按</h3><p class="split-num">${tally.noPercent}%</p><p class="small">${tally.no} 人${vote === 'no' ? ' · 含你' : ''}</p>
      </div>
    </div>
    <p class="teaser">${vote ? '数字含示例数据和你这一票；接上后端后就是全网真实统计。' : '先在上面选一个，这里才会显示你的位置。'}</p>`;
}

boot();

