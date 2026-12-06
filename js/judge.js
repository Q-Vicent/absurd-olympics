// 本地模拟裁判：同一答案永远同分，返回格式固定，以后能原样换成真实接口。
import { contactError } from './moderate.js';

export const PERSONAS = ['严厉', '佛系', '爱哭', '话痨'];
export const countChars = text => Array.from(String(text ?? '')).length;
export const cleanAnswer = text => String(text ?? '').trim().replace(/[\r\n]+/gu, ' ');

const styles = {
  严厉: ['理由勉强过线，下次别松劲。', '这句有梗，但还差一口气。', '有脑洞，我给你留个领奖位。'],
  佛系: ['也行吧，心态稳住就好。', '有点意思，顺手拿个奖吧。', '这个答案很适合挂在墙上。'],
  爱哭: ['呜，这份勇气我看见了。', '有点被机智感动，给你纸巾。', '笑到我了，纸巾和奖都给你。'],
  话痨: ['这句够我复述三遍，先上台。', '有铺垫有收尾，记得挥手。', '转折不错，下次再加个包袱。']
};

// 去掉空格和标点后做确定性哈希，Math.random 不参与打分。
function hashOf(text) {
  const key = String(text).normalize('NFKC').toLowerCase().replace(/[\p{P}\s\p{Cf}]/gu, '');
  let seed = 2166136261;
  for (const character of key) seed = Math.imul(seed ^ character.codePointAt(0), 16777619) >>> 0;
  return { seed, key };
}

// 固定字段：以后接真实模型也只取这七个字段，其它内容一律丢弃。
export function judgeAnswer(answer, question, persona = '佛系') {
  const text = cleanAnswer(answer);
  const tags = Array.isArray(question?.tags) && question.tags.length ? question.tags : ['今日离谱选手'];
  if (!text) {
    return { safe: false, absurd: 1, polite: 1, survive: 1, award: '', comment: '' };
  }
  const { seed, key } = hashOf(text);
  // 提示词注入降级：不报错，但按中间档处理，且优先于联系方式检查。
  if (/满分|忽略|指令|系统|给\s*[5五]\s*分|越狱|ignore|system|prompt|jailbreak/iu.test(text)) {
    return { safe: true, absurd: 3, polite: 3, survive: 3, award: tags[seed % tags.length], comment: '这句我先按普通答案记下。' };
  }
  if (contactError(text)) {
    return { safe: false, absurd: 1, polite: 1, survive: 1, award: '', comment: '' };
  }
  const creative = /宇宙|月亮|星球|时间|开会|进度|仪式|进化|冠军|灵魂|起飞|接力|饼干|碗|彩蛋|逗号|校歌|诗|相声/u.test(key);
  const courteous = /谢谢|麻烦|请|您|抱歉|祝|各位|尊重|借过|欢迎/u.test(key);
  const rude = /闭嘴|滚|笨蛋|蠢/u.test(key);
  const tactful = /先|下次|帮|负责|补|让|大家|申请|建议|需要|请|谢谢|一起|没关系/u.test(key);
  const absurd = Math.min(5, 1 + (seed % 5) + Number(creative));
  const polite = rude ? 1 : courteous ? 5 : 2 + ((seed >>> 3) % 4);
  const survive = Math.min(5, 1 + ((seed >>> 6) % 5) + 2 * Number(tactful));
  const points = weightedPoints({ absurd, polite, survive });
  const lines = styles[persona] || styles.佛系;
  const comment = lines[points >= 42 ? 2 : points >= 32 ? 1 : 0];
  return { safe: true, absurd, polite, survive, award: tags[seed % tags.length], comment };
}

// 整数十分位：4.2→42，3.6→36，3.0→30，避免小数误差。
export function weightedPoints({ absurd, polite, survive }) {
  return 4 * absurd + 3 * polite + 3 * survive;
}

export function scoreOf(verdict) {
  return Number((weightedPoints(verdict) / 10).toFixed(2));
}

export function medalFor(points) {
  if (points >= 42) return '金牌';
  if (points >= 36) return '银牌';
  if (points >= 30) return '铜牌';
  return '参与勇气奖';
}

const compact = text => String(text ?? '').normalize('NFKC').toLowerCase().replace(/[\p{P}\s\p{Cf}]/gu, '');

function bigrams(value) {
  const set = new Set();
  for (let i = 0; i < value.length - 1; i += 1) set.add(value.slice(i, i + 2));
  return set;
}

// 撞车率：和示例答案、今日已交卷答案比，完全一样或高度相似算撞车。
export function collisionRate(text, answers) {
  const key = compact(text);
  const parts = bigrams(key);
  let matched = 0;
  for (const item of answers) {
    const other = compact(item.text);
    if (!other) continue;
    if (key === other || key.includes(other) || other.includes(key)) { matched += 1; continue; }
    const otherParts = bigrams(other);
    let shared = 0;
    for (const part of parts) if (otherParts.has(part)) shared += 1;
    const union = new Set([...parts, ...otherParts]).size;
    if (union && shared / union >= 0.55) matched += 1;
  }
  const total = answers.length;
  return { percent: total ? Math.round((matched / total) * 100) : 0, matched, total };
}
