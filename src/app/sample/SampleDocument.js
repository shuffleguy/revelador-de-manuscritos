/**
 * Gera a imagem de exemplo: um assento fictício, desbotado e torto, sobre fundo escuro.
 * O texto é inventado, sem relação com pessoas reais.
 */
const LINES = [
  'Aos vinte e quatro dias do mês de Junho de mil',
  'setecentos e cincoenta e quatro annos nesta Igreja',
  'Matriz baptizei solemnemente e pus os Santos Oleos',
  'a Manoel filho legitimo de Antonio Pereira e de',
  'sua mulher Maria da Conceição naturaes desta',
  'freguezia, neto paterno de Domingos Alves e',
  'materno de João Fernandes; forão padrinhos',
  'Francisco da Silva e sua mulher, de que fiz este',
  'termo que asignei. O Vigr.º Joze de Souza',
];

export async function createSampleDocument() {
  try {
    await Promise.race([document.fonts.load('44px "Pinyon Script"'), new Promise((r) => setTimeout(r, 2500))]);
  } catch {
    /* sem a fonte, usa cursiva do sistema */
  }
  const page = canvas(1400, 1000);
  const pc = page.getContext('2d');
  paintPaper(pc, 1400, 1000, 7);
  pc.font = '44px "Pinyon Script", cursive';
  LINES.forEach((line, i) => {
    pc.fillStyle = `rgba(135, 98, 58, ${0.34 - (i / LINES.length) * 0.2})`;
    pc.fillText(line, 80, 150 + i * 92);
  });
  const out = canvas(1500, 1100);
  const ctx = out.getContext('2d');
  ctx.fillStyle = '#16110e';
  ctx.fillRect(0, 0, 1500, 1100);
  ctx.translate(750, 550);
  ctx.rotate(-0.035);
  ctx.translate(-700, -500);
  ctx.drawImage(page, 0, 0);
  return out;
}

function paintPaper(ctx, w, h, seed) {
  const rand = mulberry32(seed);
  ctx.fillStyle = '#d6c196';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 14; i++) {
    const cx = rand() * w;
    const cy = rand() * h;
    const r = 60 + rand() * 260;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, `rgba(${110 + rand() * 40}, ${70 + rand() * 30}, 30, ${0.08 + rand() * 0.14})`);
    g.addColorStop(1, 'rgba(110, 70, 30, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.save();
  ctx.filter = 'blur(6px)';
  ctx.strokeStyle = 'rgba(105, 65, 25, 0.28)';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.ellipse(w * 0.78, h * 0.7, w * 0.3, h * 0.34, 0.4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let j = 0; j < d.length; j += 4) {
    const n = (rand() - 0.5) * 16;
    d[j] += n;
    d[j + 1] += n;
    d[j + 2] += n * 0.8;
  }
  ctx.putImageData(img, 0, 0);
}

/** Gerador pseudoaleatório determinístico, para o exemplo sair sempre igual. */
function mulberry32(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
