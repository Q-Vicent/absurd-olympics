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
      if (lines.length === maxLines - 1) {
        const characters = Array.from(line);
        while (characters.length && ctx.measureText(characters.join('') + '…').width > maxWidth) characters.pop();
        lines.push(characters.join('') + '…');
        return lines;
      }
      lines.push(line);
      line = '';
    }
    line += character;
  }
  if (line) lines.push(line);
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
  text('你会按吗', 98, 140, 58, 900);
  text('今日两难', 760, 140, 28, 800);

  text(data.title, 80, 224, 30, 800, purple);
  if (data.code) text(data.code, 82, 262, 24, 700, '#554365');

  fill('#f0e4fb', 72, 300, 936, 340);
  text('今日处境', 96, 344, 26, 800, purple);
  paragraph(data.prompt, 96, 392, 30, 880, 42, 4);

  text(`我选了「${data.side}」`, 96, 580, 46, 900, purple);
  text(`和我一样的人：${data.percent}%`, 96, 626, 28, 700, '#554365');

  fill('#fffaf0', 72, 670, 936, 370);
  text('全场怎么选', 96, 716, 34, 900);
  text(`共 ${data.total} 人参与`, 790, 716, 22, 600, '#625475');
  const rows = [['按', data.yesPercent, ''], ['不按', data.noPercent, 'alt']];
  rows.forEach(([name, percent, kind], index) => {
    const y = 764 + index * 120;
    text(name, 96, y + 34, 30, 800, ink);
    fill('#eadff5', 190, y, 640, 40);
    fill(kind ? '#8a6bd8' : purple, 190, y, Math.max(4, Math.round(640 * percent / 100)), 40);
    text(`${percent}%`, 846, y + 32, 30, 900, purple);
  });

  fill('#dcc8fb', 72, 1066, 936, 282);
  paintCode(ctx, SHARE_URL, 96, 1092, 220);
  text('扫码你会按吗', 350, 1160, 46, 900, purple);
  text('每天一个两难，选完看百分比', 350, 1212, 27, 700);
  text(`${data.day} · 你会按吗`, 350, 1260, 23, 600, '#554365');
  if (data.local) text('本地预览二维码，仅这台设备可扫', 350, 1306, 21, 600, '#8b3d5a');

  return new Promise((resolve, reject) => canvas.toBlob(blob => {
    if (blob) resolve(blob);
    else reject(new Error('证书图片没生成，请重试。'));
  }, 'image/png'));
}
