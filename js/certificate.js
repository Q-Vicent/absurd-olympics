// 在浏览器用 Canvas 绘制三题汇总奖状，并把参赛链接画成二维码。
import qrcode from '../vendor/qrcode.mjs';
import { weightedPoints } from './judge.js';

export const shareUrl = new URL('./', location.href).href;
const font = '"Microsoft YaHei", "PingFang SC", system-ui, sans-serif';
const ink = '#231541';
const purple = '#512bb7';

function paintCode(ctx, url, x, y, width) {
  let qr;
  try {
    qr = qrcode(0, 'M');
    qr.addData(url, 'Byte');
    qr.make();
  } catch {
    throw new Error('参赛链接过长，无法生成二维码。请用站点主页地址打开。');
  }

  const modules = qr.getModuleCount();
  const dot = Math.floor(width / (modules + 8));
  if (dot < 2) throw new Error('参赛链接过长，请用更短的站点地址生成奖状。');
  // 二维码四周保留至少四格白边，避免边框干扰扫描。
  const inset = Math.floor((width - modules * dot) / 2);
  ctx.fillStyle = '#fff';
  ctx.fillRect(x, y, width, width);
  ctx.fillStyle = '#1a1426';
  for (let row = 0; row < modules; row += 1) {
    for (let col = 0; col < modules; col += 1) {
      if (qr.isDark(row, col)) ctx.fillRect(x + inset + col * dot, y + inset + row * dot, dot, dot);
    }
  }
}

function lineWrap(ctx, value, maxWidth) {
  const lines = [];
  let line = '';
  for (const character of value) {
    if (line && ctx.measureText(line + character).width > maxWidth) {
      lines.push(line);
      line = '';
    }
    line += character;
  }
  if (line) lines.push(line);
  return lines;
}

export async function buildCertificate(round, result, playerName) {
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 1320;
  const ctx = canvas.getContext('2d');
  const fill = (color, x, y, width, height) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
  };
  const text = (value, x, y, size, weight = 500, color = ink) => {
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  };
  const paragraph = (value, x, y, size, width, leading, color = ink) => {
    ctx.font = `600 ${size}px ${font}`;
    const lines = lineWrap(ctx, value, width);
    lines.forEach((line, index) => text(line, x, y + index * leading, size, 600, color));
    return y + lines.length * leading;
  };

  fill(purple, 0, 0, 900, 1320);
  fill('#fcf4df', 26, 26, 848, 1268);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  ctx.strokeRect(42, 42, 816, 1236);
  fill('#ffc742', 72, 70, 756, 103);
  text('离谱奥运会', 93, 135, 49, 900);
  text('参赛奖状', 704, 135, 23, 750);
  text(`${result.medal} · ${result.score === null ? '全轮弃权' : `${result.score.toFixed(2)} 分`}`, 74, 222, 28, 850, purple);
  text(result.award, 73, 287, 53, 900);
  text(playerName, 77, 331, 24, 750);

  round.answers.forEach(({ question, text: answer, verdict }, index) => {
    const y = 357 + index * 224;
    fill(index % 2 === 0 ? '#f0e4fb' : '#fffaf0', 72, y, 756, 209);
    text(`${index + 1}  ${question.title}`, 94, y + 40, 27, 850, purple);
    if (!verdict) {
      text('本题弃权', 94, y + 84, 25, 650);
      return;
    }
    text(`${(weightedPoints(verdict) / 10).toFixed(1)} 分`, 720, y + 40, 24, 800, purple);
    const next = paragraph(answer, 94, y + 86, 27, 710, 37);
    paragraph(`${round.persona}裁判｜${verdict.comment}`, 94, next + 7, 22, 710, 29, '#554365');
  });

  fill('#dcc8fb', 72, 1044, 756, 200);
  paintCode(ctx, shareUrl, 86, 1058, 172);
  text('扫码参赛', 286, 1140, 42, 900, purple);
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname);
  text(local ? '本地预览二维码，仅供这台设备访问' : '三道校园离谱题，换你来应战', 288, 1186, 24, 650);

  return new Promise((resolve, reject) => canvas.toBlob(blob => {
    if (blob) resolve(blob);
    else reject(new Error('奖状图片没生成，请重试。'));
  }, 'image/png'));
}
