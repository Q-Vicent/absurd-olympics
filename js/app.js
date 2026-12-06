// 管理首页、选裁判、三题倒计时和最后的奖状页面。
import { drawQuestions, loadQuestions } from './questions.js';
import { ANSWER_LIMIT, PERSONAS, answerError, cleanAnswer, countChars, judgeAnswer, summarize } from './judge.js';
import { buildCertificate, shareUrl } from './certificate.js';

const main = document.querySelector('#main');
const rulesLink = document.querySelector('.header-rules');
const homeContent = main.innerHTML;
const timeLimit = 30;
const escape = text => String(text).replace(/[&<>"']/gu, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
let pool;
let round;
let countdown;
let certificateUrl;

function show(markup) {
  clearInterval(countdown);
  if (certificateUrl) {
    URL.revokeObjectURL(certificateUrl);
    certificateUrl = undefined;
  }
  main.innerHTML = markup;
  rulesLink.hidden = true;
  history.replaceState(null, '', location.pathname + location.search);
  window.scrollTo(0, 0);
  main.querySelector('h1').focus({ preventScroll: true });
}

function bindHome() {
  main.querySelector('#start').addEventListener('click', async event => {
    const button = event.currentTarget;
    const error = main.querySelector('#load-error');
    button.disabled = true;
    error.hidden = true;
    try {
      pool ??= await loadQuestions();
      if (pool.length < 3) throw new Error('题库至少需要 3 道题。');
      setup();
    } catch (failure) {
      error.textContent = failure instanceof TypeError ? '题库没有加载成功，请刷新页面重试。' : failure.message;
      error.hidden = false;
    } finally {
      button.disabled = false;
    }
  });
}

function goHome() {
  show(homeContent);
  rulesLink.hidden = false;
  bindHome();
}

function setup() {
  const descriptions = ['嘴上严格，分数照算。', '慢悠悠地看完你这句。', '笑着笑着就感动了。', '点评总比别人多两句。'];
  show(`<section class="narrow subpage"><h1 class="page-title" tabindex="-1">选位裁判</h1>
    <p class="page-intro">裁判只换点评口吻。开始后，第一题立刻计时。</p>
    <form class="surface setup"><fieldset><legend>裁判口吻</legend><div class="choice-grid">
    ${PERSONAS.map((name, index) => `<label class="choice"><input type="radio" name="persona" value="${name}" ${index === 1 ? 'checked' : ''}><span><strong>${name}裁判</strong><br><span class="small">${descriptions[index]}</span></span></label>`).join('')}
    </div></fieldset><div class="form-actions"><button class="button button-primary">第一题，开始</button><button class="button" type="button" id="go-home">回首页</button></div></form></section>`);
  main.querySelector('#go-home').addEventListener('click', goHome);
  main.querySelector('form').addEventListener('submit', event => {
    event.preventDefault();
    const persona = new FormData(event.currentTarget).get('persona');
    const alias = `今日选手 ${String(Math.floor(Math.random() * 10_000)).padStart(4, '0')}`;
    round = { questions: drawQuestions(pool), persona, alias, answers: [] };
    showQuestion();
  });
}

function showQuestion(feedback = '') {
  const position = round.answers.length;
  const question = round.questions[position];
  show(`<section class="narrow subpage">
    <div class="game-top"><ol class="steps" aria-label="第 ${position + 1} 题，共 3 题">
    ${round.questions.map((_, index) => `<li ${index === position ? 'aria-current="step"' : ''}>${index + 1}</li>`).join('')}</ol>
    <span class="timer" id="timer" role="timer">30 秒</span></div>
    ${feedback ? `<p class="feedback" role="status">${escape(feedback)}</p>` : ''}
    <form class="surface" novalidate>
      <h1 class="page-title question-title" tabindex="-1">${escape(question.title)}</h1>
      <p class="question" id="prompt">${escape(question.prompt)}</p>
      <label class="visually-hidden" for="answer">你的答案</label><textarea class="answer-box" id="answer" rows="3" placeholder="用一句话回答…" aria-describedby="prompt remaining"></textarea>
      <div class="answer-meta small"><span>请勿填写真实姓名或联系方式</span><span id="remaining">剩余 40 字</span></div>
      <p id="answer-error" class="error" role="alert" hidden></p>
      <div class="form-actions"><button class="button button-primary" type="submit">提交本题</button></div>
    </form></section>`);

  const field = main.querySelector('#answer');
  const remaining = main.querySelector('#remaining');
  const timer = main.querySelector('#timer');
  const error = main.querySelector('#answer-error');
  const deadline = Date.now() + timeLimit * 1000;
  let finished = false;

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
    const problem = answerError(text);
    if (problem && !timedOut) {
      error.hidden = false;
      error.textContent = problem;
      field.setAttribute('aria-invalid', 'true');
      field.focus();
      return;
    }
    finished = true;
    clearInterval(countdown);
    const note = !timedOut ? '' : !text ? '时间到，本题弃权。' : problem ? `时间到，本题弃权。${problem}` : '时间到，已自动提交本题。';
    round.answers.push({ question, text: problem ? '' : text, verdict: problem ? null : judgeAnswer(text, question, round.persona), note });
    if (round.answers.length === round.questions.length) showResults(note);
    else showQuestion(note);
  }

  function tick() {
    const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    if (timer.textContent !== `${seconds} 秒`) timer.textContent = `${seconds} 秒`;
    timer.classList.toggle('danger', seconds <= 5);
    if (seconds === 0) submit(true);
  }

  main.querySelector('form').addEventListener('submit', event => {
    event.preventDefault();
    submit(Date.now() >= deadline);
  });
  countdown = setInterval(tick, 100);
}

function showResults(feedback) {
  const result = summarize(round.answers);
  const total = result.score === null ? '全轮弃权' : `${result.score.toFixed(2)} 分`;
  show(`<section class="wrap subpage"><h1 class="page-title" tabindex="-1">你的专属奖状</h1>
    <p class="page-intro">${escape(round.persona)}裁判 · 本地模拟评分</p>
    ${feedback ? `<p class="feedback" role="status">${escape(feedback)}</p>` : ''}
    <div class="result-layout">
      <div class="result">
        <div class="result-from"><span>${escape(result.medal)}</span><span>${total}</span></div>
        <h2>${escape(result.award)}</h2>
        ${result.score === null ? '' : '<p class="small">总分取已作答题目的平均分。</p>'}
        <ol class="answer-results">${round.answers.map(({ question, text, verdict }) => `<li>
          <strong>${escape(question.title)}</strong>
          ${verdict ? `<blockquote>${escape(text)}</blockquote><p>${escape(verdict.comment)}</p>
          <dl><div><dt>离谱度</dt><dd>${verdict.absurd}</dd></div><div><dt>体面度</dt><dd>${verdict.polite}</dd></div><div><dt>求生欲</dt><dd>${verdict.survive}</dd></div></dl>` : '<p class="small">本题弃权</p>'}</li>`).join('')}</ol>
      </div>
      <div class="surface share-tools">
        <h2>保存和分享</h2>
        <div class="name-control"><label class="choice"><input type="checkbox" id="use-nickname"><span>奖状用自填昵称</span></label>
        <label class="nickname-field" id="nickname-field" hidden>你的昵称<input id="nickname" class="input" maxlength="20" autocomplete="off" placeholder="请输入 1 到 10 字"></label></div>
        <img class="certificate-preview" id="certificate-preview" alt="含三题答案、裁判点评和参赛二维码的奖状预览">
        <p class="small">微信里可长按奖状图片保存。</p>
        <div class="form-actions"><button id="save" type="button" class="button button-primary" disabled>保存图片</button><button id="copy" type="button" class="button">复制分享文案</button></div>
        <p id="share-status" class="small" role="status"></p><textarea id="manual-copy" class="answer-box" aria-label="分享文案" readonly hidden></textarea>
      </div>
    </div>
    <div class="form-actions"><button id="replay" type="button" class="button">再赛一轮</button><button id="home" type="button" class="button">回首页</button></div>
    </section>`);

  main.querySelector('#replay').addEventListener('click', setup);
  main.querySelector('#home').addEventListener('click', goHome);
  bindSharing(result, total);
}

function bindSharing(result, total) {
  const toggle = main.querySelector('#use-nickname');
  const nicknameField = main.querySelector('#nickname-field');
  const nickname = main.querySelector('#nickname');
  const preview = main.querySelector('#certificate-preview');
  const status = main.querySelector('#share-status');
  const save = main.querySelector('#save');
  const manualCopy = main.querySelector('#manual-copy');
  let revision = 0;

  async function refresh() {
    const generation = ++revision;
    const name = toggle.checked ? nickname.value.trim() : round.alias;
    const canUseName = name && countChars(name) <= 10 && !answerError(name);
    save.disabled = true;
    status.textContent = toggle.checked && !canUseName ? '请输入 1 到 10 字昵称，避免使用真实姓名或联系方式。奖状暂用选手代号。' : '';
    try {
      const blob = await buildCertificate(round, result, toggle.checked && canUseName ? name : round.alias);
      if (generation !== revision || !preview.isConnected) return;
      if (certificateUrl) URL.revokeObjectURL(certificateUrl);
      certificateUrl = URL.createObjectURL(blob);
      preview.src = certificateUrl;
      save.disabled = false;
    } catch (failure) {
      if (generation === revision) status.textContent = failure.message;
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
    link.download = '离谱奥运会奖状.png';
    document.body.append(link);
    link.click();
    link.remove();
    status.textContent = '已发起保存。微信里也可以长按图片保存。';
  });
  main.querySelector('#copy').addEventListener('click', async () => {
    const text = `我在离谱奥运会拿到了「${result.award}」！${total}。三道校园神题，换你来试试：${shareUrl}`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      manualCopy.value = text;
      manualCopy.hidden = false;
      manualCopy.focus();
      manualCopy.select();
      manualCopy.setSelectionRange(0, text.length);
      try {
        if (!document.execCommand('copy')) throw new Error();
      } catch {
        status.textContent = '长按选中的文案即可复制。';
        return;
      }
    }
    manualCopy.hidden = true;
    status.textContent = '分享文案已复制。';
  });
  refresh();
}

bindHome();
