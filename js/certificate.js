// 用 Canvas 画 1080×1440 竖版群像奖状，二维码在浏览器本地生成。
import qrcode from '../vendor/qrcode.mjs';

// 上线后如需固定二维码地址，只改下面这一行。
export const SHARE_URL = new URL('./', location.href).href;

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
    throw new Error('链接太长，二维码生成失败。请用站点主页地址打开。');
  }
  const count = qr.getModuleCount();
  const dot = Math.floor(width / (count + 8));
  if (dot < 2) throw new Error('链接太长，二维码生成失败。');
  const inset = Math.floor((width - count * dot) / 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x, y, width, width);
  ctx.fillStyle = '#1a1426';
  for (let row = 0; row < count; row += 1) {
    for (let col = 0; col < count; col += 1) {
      if (qr.isDark(row, col)) ctx.fillRect(x + inset + col * dot, y + inset + row * dot, dot, dot);
    }
  }
}

function wrap(ctx, value, maxWidth, maxLines = 2) {
  const lines = [];
  let line = '';
  for (const character of String(value)) {
    if (line && ctx.measureText(line + character).width > maxWidth) {
      lines.push(line);
      line = '';
      if (lines.length === maxLines) break;
    }
    line += character;
  }
  if (lines.length < maxLines && line) lines.push(line);
  if (lines.length) {
    const last = lines[lines.length - 1];
    if (ctx.measureText(last).width > maxWidth) lines[lines.length - 1] = last.slice(0, -1) + '…';
  }
  return lines;
}

export async function buildCertificate(data) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1440;
  const ctx = canvas.getContext('2d');
  const fill = (color, x, y, width, height) => { ctx.fillStyle = color; ctx.fillRect(x, y, width, height); };
  const text = (value, x, y, size, weight = 600, color = ink) => {
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.fillStyle = color;
    ctx.fillText(String(value), x, y);
  };
  const paragraph = (value, x, y, size, width, leading, maxLines = 2, color = ink) => {
    ctx.font = `600 ${size}px ${font}`;
    const lines = wrap(ctx, value, width, maxLines);
    lines.forEach((line, index) => text(line, x, y + index * leading, size, 600, color));
    return y + lines.length * leading;
  };

  fill(purple, 0, 0, 1080, 1440);
  fill('#fcf4df', 26, 26, 1028, 1388);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 48, 984, 1344);
  fill('#ffc742', 72, 68, 936, 108);
  text('离谱奥运会', 98, 140, 58, 900);
  text('今日离谱证书', 760, 140, 28, 800);

  text(`${data.medal} · ${Number(data.score).toFixed(1)} 分`, 80, 224, 30, 800, purple);
  text(data.award, 78, 294, 60, 900);
  text(data.code, 82, 340, 26, 700, '#554365');

  fill('#f0e4fb', 72, 370, 936, 220);
  text('我的这一句', 96, 412, 26, 800, purple);
  paragraph(data.text, 96, 462, 34, 880, 46, 3);
  paragraph(`裁判点评：${data.comment}`, 96, 566, 25, 880, 34, 1, '#554365');

  const collision = data.collision || { percent: 0 };
  const collisionText = collision.percent ? `你的答案和 ${collision.percent}% 的人撞了（示例数据）` : '全场独一份（示例数据）';
  text(collisionText, 82, 632, 25, 700, purple);

  fill('#fffaf0', 72, 670, 936, 370);
  text('今日同题群像', 96, 716, 34, 900);
  text('以下为示例答案', 790, 716, 22, 600, '#625475');
  (data.others || []).forEach((item, index) => {
    const y = 750 + index * 96;
    fill(index % 2 === 0 ? '#f6ecff' : '#fff4dc', 92, y, 896, 88);
    text(`${item.code}｜${item.award || '今日离谱选手'}`, 108, y + 34, 22, 800, purple);
    paragraph(item.text, 108, y + 70, 24, 860, 30, 1, '#3c2b55');
  });

  fill('#dcc8fb', 72, 1066, 936, 282);
  paintCode(ctx, SHARE_URL, 96, 1092, 220);
  text('扫码来应战', 350, 1160, 46, 900, purple);
  text(data.revealed ? '已开奖，来看看你排第几' : '今晚 22:00 开奖，来看你排第几', 350, 1212, 27, 700);
  text(`今日 ${data.answerCount} 人同题 · 证书由离谱奥运会生成`, 350, 1260, 23, 600, '#554365');
  if (data.local) text('本地预览二维码，仅这台设备可扫', 350, 1306, 21, 600, '#8b3d5a');

  return new Promise((resolve, reject) => canvas.toBlob(blob => {
    if (blob) resolve(blob);
    else reject(new Error('证书图片没生成，请重试。'));
  }, 'image/png'));
}
