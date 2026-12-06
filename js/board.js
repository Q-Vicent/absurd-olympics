// 榜单渲染：评分榜与人气榜切换，开奖后开放三个一键反应。
import * as store from './store.js';

export const escapeHtml = text => String(text ?? '').replace(/[&<>"']/gu, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

const totalReactions = entry => store.REACTIONS.reduce((sum, type) => sum + (entry.reactions?.[type] || 0), 0);

export function rankEntries(entries, mode = 'score') {
  return [...entries].sort((a, b) => {
    const popularity = mode === 'pop' ? totalReactions(b) - totalReactions(a) : 0;
    return popularity || b.score - a.score || String(a.ts).localeCompare(String(b.ts)) || a.id.localeCompare(b.id);
  });
}

export function renderBoard(container, { entries, day, mode, onSort, onReact }) {
  const sorted = rankEntries(entries, mode);
  container.innerHTML = `<div class="tabs" role="group" aria-label="榜单类型">
      <button type="button" class="tab" data-mode="score" aria-pressed="${mode === 'score'}">评分榜</button>
      <button type="button" class="tab" data-mode="pop" aria-pressed="${mode === 'pop'}">人气榜</button>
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
        const active = Boolean(store.myReactions(entry.id, day)[type]);
        return `<button type="button" class="react ${active ? 'active' : ''}" data-id="${escapeHtml(entry.id)}" data-type="${type}" aria-pressed="${active}">${type} ${count}</button>`;
      }).join('')}</div>
    </li>`).join('')}</ol>`;

  container.querySelectorAll('.tab').forEach(button => button.addEventListener('click', () => onSort(button.dataset.mode)));
  container.querySelectorAll('.react').forEach(button => button.addEventListener('click', () => onReact(button.dataset.id, button.dataset.type)));
}
