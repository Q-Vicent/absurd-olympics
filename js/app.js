// 页面总控：今日一题、30 秒交卷、揭晓榜单和证书分享。
import { loadQuestions, pickQuestion } from './questions.js';
import { judgeAnswer, scoreOf, medalFor, weightedPoints, collisionRate, countChars, cleanAnswer } from './judge.js';
import { loadBannedWords, answerError, nicknameError, ANSWER_LIMIT } from './moderate.js';
import * as store from './store.js';
import { renderBoard, escapeHtml } from './board.js';
import { buildCertificate, SHARE_URL } from './certificate.js';

const app = document.querySelector('#app');
const TIME_LIMIT = 30;
let pool = [];
let banned = [];
let question = null;
let day = '';
let countdown = null;
let certificateUrl = null;
let revision = 0;

function stopTimer() {
  if (countdown) { clearInterval(countdown); countdown = null; }
}

function revokeCertificate() {
  if (certificateUrl) { URL.revokeObjectURL(certificateUrl); certificateUrl = null; }
}

async function boot() {
  try {
    const [questions, words] = await Promise.all([loadQuestions(), loadBannedWords()]);
    await store.init();
    pool = questions;
    banned = words;
    day = store.dayKey();
    question = pickQuestion(pool, new Date());
    render();
  } catch (error) {
    app.innerHTML = `<section class="surface"><h1>加载失败</h1><p class="error">${escapeHtml(error.message)}</p><button class="button" id="retry" type="button">重试</button></section>`;
    app.querySelector('#retry').addEventListener('click', () => location.reload());
  }
}

function render() {
  stopTimer();
  revokeCertificate();
  const session = store.getSession(day);
  const author = store.getAuthor(store.prevDayKey(day));
  app.innerHTML = `
    <section class="today-card">
      <div class="today-top"><span class="eyebrow">今日一题 · ${day}</span><span class="pill">免登录 · 30 秒</span></div>
      <h1 class="page-title">${escapeHtml(question.title)}</h1>
      <p class="question">${escapeHtml(question.prompt)}</p>
      ${author ? `<p class="small">本题由昨日的 ${escapeHtml(author.code || '匿名选手')} 命题（本地演示）</p>` : ''}
      <div id="answer-area"></div>
    </section>
    <section class="board-card" id="board-card" aria-labelledby="board-title"></section>
    <section class="rules" id="rules">
      <h2>怎么玩</h2>
      <ol>
        <li><strong>一句话交卷</strong><span>每天只有一道题，30 秒、最多 40 字，不登录。</span></li>
        <li><strong>立刻出称号</strong><span>离谱度、体面度、求生欲打分，再看撞车率。</span></li>
        <li><strong>22:00 开奖</strong><span>开奖前只显示人数；开奖后放出全部答案和榜单。</span></li>
        <li><strong>存图去分享</strong><span>证书带二维码，可保存图片、复制文案和链接。</span></li>
      </ol>
      <p class="small">题目均为虚构处境。不写真实姓名、联系方式或违规行为。本阶段榜单和点击数只保存在你自己的设备里，路演请如实说明。</p>
    </section>`;

  if (session.mine?.abstain) showAbstain();
  else if (session.mine) showResult(session.mine);
  else showForm();
  renderBoardCard();
}

function showForm() {
  const area = app.querySelector('#answer-area');
  area.innerHTML = `<form class="answer-form" novalidate>
    <label class="visually-hidden" for="answer">你的答案</label>
    <textarea class="answer-box" id="answer" rows="3" maxlength="60" placeholder="用一句话回答…" aria-describedby="remaining"></textarea>
    <div class="answer-meta small"><span>请勿写真实姓名、联系方式或违规内容</span><span id="remaining">剩余 40 字</span></div>
    <div class="timer-row"><span class="timer" id="timer" role="timer">30 秒</span><span class="small">时间到会自动交卷</span></div>
    <p class="error" id="answer-error" role="alert" hidden></p>
    <label class="choice"><input type="checkbox" id="private"><span>不上榜，只自己看</span></label>
    <div class="form-actions"><button class="button button-primary" type="submit">交卷</button></div>
  </form>`;

  const field = area.querySelector('#answer');
  const remaining = area.querySelector('#remaining');
  const timer = area.querySelector('#timer');
  const error = area.querySelector('#answer-error');
  const deadline = Date.now() + TIME_LIMIT * 1000;
  let finished = false;
  field.focus({ preventScroll: true });

  field.addEventListener('input', () => {
    const left = ANSWER_LIMIT - countChars(cleanAnswer(field.value));
    remaining.textContent = left >= 0 ? `剩余 ${left} 字` : `超出 ${-left} 字`;
    remaining.classList.toggle('limit', left < 0);
    error.hidden = true;
    field.removeAttribute('aria-invalid');
  });

  function submit(timedOut) {
    if (finished) return;
    const text = cleanAnswer(field.value);
    const problem = answerError(text, banned);
    if (problem && !timedOut) {
      error.textContent = problem;
      error.hidden = false;
      field.setAttribute('aria-invalid', 'true');
      field.focus();
      return;
    }
    finished = true;
    stopTimer();
    // 超时或内容不合规时按弃权处理，不会把违规内容写进榜单。
    if (!text || problem) {
      store.submitAnswer({ abstain: true, listed: false, ts: new Date().toISOString() }, day);
      render();
      return;
    }
    const verdict = judgeAnswer(text, question, '佛系');
    if (!verdict.safe) {
      store.submitAnswer({ abstain: true, listed: false, ts: new Date().toISOString() }, day);
      render();
      return;
    }
    const before = store.getAnswerEntries(question.id, day);
    const collision = collisionRate(text, before);
    const points = weightedPoints(verdict);
    const digits = String(Math.floor(Math.random() * 10000)).padStart(4, '0');
    const entry = {
      id: `mine-${day}`,
      code: `今日摆烂选手 ${digits}`,
      text,
      verdict,
      absurd: verdict.absurd,
      polite: verdict.polite,
      survive: verdict.survive,
      score: scoreOf(verdict),
      medal: medalFor(points),
      award: verdict.award,
      collision,
      ts: new Date().toISOString(),
      listed: !area.querySelector('#private').checked
    };
    store.submitAnswer(entry, day);
    render();
  }

  function tick() {
    const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    timer.textContent = `${seconds} 秒`;
    timer.classList.toggle('danger', seconds <= 5);
    if (seconds === 0) submit(true);
  }

  area.querySelector('form').addEventListener('submit', event => {
    event.preventDefault();
    submit(Date.now() >= deadline);
  });
  countdown = setInterval(tick, 200);
}

function showAbstain() {
  app.querySelector('#answer-area').innerHTML = `<div class="result-card">
    <h2>本题弃权</h2>
    <p>时间到了，或者答案没通过检查。这一题没有进榜，也没有证书。</p>
    <div class="form-actions"><button class="button button-primary" id="again" type="button">再答一次</button></div>
  </div>`;
  app.querySelector('#again').addEventListener('click', () => { store.clearMine(day); render(); });
}

function showResult(entry) {
  const area = app.querySelector('#answer-area');
  const revealed = store.isRevealed(day);
  const entries = store.getAnswerEntries(question.id, day);
  const ranked = revealed ? (() => {
    const sorted = [...entries].sort((a, b) => b.score - a.score);
    const index = sorted.findIndex(item => item.isMine);
    return index < 0 ? '' : `你的名次：第 ${index + 1} 名 / 共 ${sorted.length} 人（前 ${Math.round((index + 1) / sorted.length * 100)}%）`;
  })() : '';

  area.innerHTML = `<div class="result-card">
    <div class="result-top"><span class="medal">${escapeHtml(entry.medal)}</span><span class="score">${Number(entry.score).toFixed(1)} 分</span><span class="pill">已交卷</span></div>
    <h2 class="award">${escapeHtml(entry.award)}</h2>
    <blockquote>${escapeHtml(entry.text)}</blockquote>
    <p class="comment">裁判：${escapeHtml(entry.verdict.comment)}</p>
    <p class="dims small">离谱度 ${entry.absurd} · 体面度 ${entry.polite} · 求生欲 ${entry.survive}</p>
    <p class="collision">${entry.collision.percent ? `你的答案和 ${entry.collision.percent}% 的人撞了（示例数据）` : '全场独一份（示例数据）'}</p>
    ${ranked ? `<p class="rank">${ranked}</p>` : '<p class="small">今日答案 22:00 揭晓，先看看你的分数。</p>'}
    ${entry.listed === false ? '<p class="small">你选择了不上榜，证书依然可以生成。</p>' : ''}
    <label class="choice"><input type="checkbox" id="use-nickname"><span>证书用自填昵称（最多 8 字）</span></label>
    <label class="nickname-field" id="nickname-field" hidden>昵称<input class="input" id="nickname" maxlength="8" autocomplete="off"></label>
    <img class="certificate-preview" id="cert-preview" alt="包含你的答案、称号、群像和二维码的证书预览">
    <p id="cert-status" class="small" role="status"></p>
    <div class="form-actions">
      <button class="button button-primary" id="save" type="button" disabled>保存图片</button>
      <button class="button" id="copy-text" type="button">复制分享文案</button>
      <button class="button" id="copy-link" type="button">复制链接</button>
    </div>
    <div class="form-actions"><button class="button" id="again" type="button">再答一次</button></div>
  </div>`;

  area.querySelector('#again').addEventListener('click', () => { store.clearMine(day); render(); });
  bindCertificate(area, entry, entries, revealed);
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

function bindCertificate(area, entry, entries, revealed) {
  const toggle = area.querySelector('#use-nickname');
  const nicknameField = area.querySelector('#nickname-field');
  const nickname = area.querySelector('#nickname');
  const preview = area.querySelector('#cert-preview');
  const status = area.querySelector('#cert-status');
  const save = area.querySelector('#save');
  let localRevision = 0;

  async function refresh() {
    const generation = ++localRevision;
    const custom = toggle.checked ? nickname.value.trim() : '';
    const problem = custom ? nicknameError(custom, banned) : '';
    const displayName = custom && !problem ? custom : entry.code;
    status.textContent = problem ? `${problem}证书暂用选手代号。` : '';
    save.disabled = true;
    try {
      const others = entries.filter(item => !item.isMine).slice(0, 3).map(item => ({
        code: item.code, text: item.text, award: item.award || '今日离谱选手'
      }));
      const blob = await buildCertificate({
        code: displayName,
        medal: entry.medal,
        score: entry.score,
        award: entry.award,
        text: entry.text,
        comment: entry.verdict.comment,
        collision: entry.collision,
        others,
        revealed,
        answerCount: entries.length,
        local: ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname)
      });
      if (generation !== localRevision || !preview.isConnected) return;
      revokeCertificate();
      certificateUrl = URL.createObjectURL(blob);
      preview.src = certificateUrl;
      save.disabled = false;
    } catch (error) {
      if (generation === localRevision) status.textContent = error.message;
    }
  }

  toggle.addEventListener('change', () => {
    nicknameField.hidden = !toggle.checked;
    if (toggle.checked) nickname.focus();
    refresh();
  });
  nickname.addEventListener('input', refresh);

  save.addEventListener('click', () => {
    if (!certificateUrl) return;
    const link = document.createElement('a');
    link.href = certificateUrl;
    link.download = '离谱奥运会证书.png';
    document.body.append(link);
    link.click();
    link.remove();
    store.bumpClick('save', day);
    status.textContent = '已发起保存。微信里也可以长按图片保存。';
  });

  area.querySelector('#copy-text').addEventListener('click', async () => {
    const message = `我在离谱奥运会拿到「${entry.award}」${Number(entry.score).toFixed(1)} 分。今晚 22:00 开奖，来看你排第几：${SHARE_URL}`;
    status.textContent = await copy(message) ? '分享文案已复制，记得保存上面的证书图。' : '复制失败，请长按下方链接手动复制。';
    store.bumpClick('copy', day);
  });

  area.querySelector('#copy-link').addEventListener('click', async () => {
    status.textContent = await copy(SHARE_URL) ? '链接已复制，可以发到微信群或私聊。' : '复制失败，请从地址栏复制。';
    store.bumpClick('link', day);
  });

  refresh();
}

function renderBoardCard() {
  const card = app.querySelector('#board-card');
  const entries = store.getAnswerEntries(question.id, day);
  const revealed = store.isRevealed(day);

  if (revealed && !store.getAuthor(day) && entries.length) {
    const candidates = entries.filter(item => !item.isSeed);
    const poolForAuthor = candidates.length ? candidates : entries;
    const winner = [...poolForAuthor].sort((a, b) => b.score - a.score)[0];
    store.setAuthor(day, { code: winner.code, text: winner.text });
  }

  const author = store.getAuthor(day);
  card.innerHTML = `<div class="board-head"><h2 id="board-title">今日榜单</h2><span class="pill">${revealed ? '已开奖' : '22:00 开奖'}</span></div>
    ${revealed
      ? `<p class="winner">今日出题权：${escapeHtml(author?.code || '示例选手')} · 明天的题由 TA 出（本地演示）</p>`
      : `<p class="teaser">今日 ${entries.length} 人已交卷，答案 22:00 揭晓。先答先占位。</p><button class="button" id="demo-reveal" type="button">提前看看开奖效果（演示）</button>`}
    <div id="board-list"></div>`;

  renderBoard(card.querySelector('#board-list'), {
    entries,
    revealed,
    onChange: () => renderBoardCard()
  });

  const demo = card.querySelector('#demo-reveal');
  if (demo) demo.addEventListener('click', () => { store.setDemoReveal(true); render(); });
}

boot();
