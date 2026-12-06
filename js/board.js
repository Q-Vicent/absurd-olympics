// 榜单渲染：评分榜与人气榜切换，开奖后开放三个一键反应。
import * as store from './store.js';

export const escapeHtml = text => String(text ?? '').replace(/[&<>"']/gu, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

const totalReactions = entry => store.REACTIONS.reduce((sum, type) => sum + (entry.reactions?.[type] || 0), 0);

export function renderBoard(container, { entries, revealed, onChange }) {
  let mode = 'score';

  function draw() {
    const sorted = [...entries].sort((a, b) => {
      if (mode === 'pop') return totalReactions(b) - totalReactions(a) || b.score - a.score;
      return b.score - a.score || String(a.ts).localeCompare(String(b.ts));
    });
    container.innerHTML = `<div class="tabs" role="tablist" aria-label="榜单类型">
      <button type="button" class="tab" role="tab" data-mode="score" aria-selected="${mode === 'score'}">评分榜</button>
      <button type="button" class="tab" role="tab" data-mode="pop" aria-selected="${mode === 'pop'}">人气榜</button>
    </div>
    <ol class="entries">${sorted.map((entry, index) => `<li class="entry ${entry.isMine ? 'mine' : ''}">
      <div class="entry-head"><span class="rank">${String(index + 1).padStart(2, '0')}</span>
      <strong>${escapeHtml(entry.code)}</strong>
      ${entry.isMine ? '<span class="badge mine-badge">这是你的</span>' : ''}
      ${entry.isSeed ? '<span class="badge">示例</span>' : ''}
      <span class="score">${Number(entry.score).toFixed(1)} 分 · ${escapeHtml(entry.medal)}</span></div>
      <p class="entry-text">${escapeHtml(entry.text)}</p>
      <p class="entry-award">称号：${escapeHtml(entry.award || '今日离谱选手')}</p>
      <div class="reactions">${store.REACTIONS.map(type => {
        const count = entry.reactions?.[type] || 0;
        const active = Boolean(store.myReactions(entry.id)[type]);
        return revealed
          ? `<button type="button" class="react ${active ? 'active' : ''}" data-id="${escapeHtml(entry.id)}" data-type="${type}" aria-pressed="${active}">${type} ${count}</button>`
          : `<span class="react-off">${type} ${count}</span>`;
      }).join('')}</div>
    </li>`).join('')}</ol>`;

    container.querySelectorAll('.tab').forEach(button => button.addEventListener('click', () => {
      mode = button.dataset.mode;
      draw();
    }));

    container.querySelectorAll('.react').forEach(button => button.addEventListener('click', () => {
      store.toggleReaction(button.dataset.id, button.dataset.type);
      onChange?.();
    }));
  }

  draw();
}
