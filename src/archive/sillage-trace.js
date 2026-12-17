// Measure the final wrapping once. The reply stays one selectable, accessible text node.
export function traceReply(answer, onFinish) {
  if (!CSS.supports('mask-image', 'linear-gradient(black, transparent)')) return;
  const range = document.createRange();
  range.selectNodeContents(answer);
  const bounds = answer.getBoundingClientRect();
  const lines = [];
  for (const rect of range.getClientRects()) {
    if (!rect.width || !rect.height) continue;
    const y = rect.top - bounds.top + rect.height / 2;
    const last = lines.at(-1);
    // Emoji, fallback fonts and mixed-direction text can split a single visual line.
    if (last && Math.abs(y - last.y) < rect.height / 2) {
      last.right = Math.max(last.right, rect.right - bounds.left);
    } else {
      lines.push({ y, right: rect.right - bounds.left });
    }
  }
  if (!lines.length) return;

  const mist = document.createElement('canvas');
  const ctx = mist.getContext('2d');
  if (!ctx) return;
  mist.className = 'scent-trace';
  mist.setAttribute('aria-hidden', 'true');
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  mist.width = Math.ceil(bounds.width * scale);
  mist.height = Math.ceil(48 * scale);
  ctx.scale(scale, scale);
  mist.style.width = bounds.width + 'px';
  mist.style.top = answer.offsetTop + 'px';
  mist.style.left = answer.offsetLeft + 'px';
  const style = getComputedStyle(answer);
  const ink = style.getPropertyValue('--ink').trim();
  const warm = style.getPropertyValue('--bloom').trim();
  const leading = parseFloat(style.lineHeight);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 12);
  glow.addColorStop(0, ink);
  glow.addColorStop(0.23, warm + 'aa');
  glow.addColorStop(1, warm + '00');
  const turn = answer.parentElement;
  turn.append(mist);
  turn.classList.add('writing');
  const distance = lines.reduce((sum, line) => sum + line.right + 12, 0);
  const duration = Math.min(1650, 360 + answer.textContent.length * 4);
  const start = performance.now();
  let frame;

  function finish() {
    cancelAnimationFrame(frame);
    answer.style.removeProperty('mask');
    mist.remove();
    turn.classList.remove('writing');
    onFinish();
  }

  function draw(now) {
    const progress = Math.max(0, (now - start) / duration);
    if (progress >= 1 || !answer.isConnected || document.body.classList.contains('still')) {
      finish();
      return;
    }
    let x = progress * distance;
    let index = 0;
    while (index < lines.length - 1 && x > lines[index].right + 12) {
      x -= lines[index++].right + 12;
    }
    const { y } = lines[index];
    const top = Math.max(0, Math.round(y - leading / 2));
    const height = Math.round(y + leading / 2) - top;
    answer.style.mask =
      `linear-gradient(black 0 0) 0 0 / 100% ${top}px no-repeat,` +
      `linear-gradient(90deg,black ${x - 22}px,transparent ${x}px) 0 ${top}px / 100% ${height}px no-repeat`;

    // Two fine, twisting filaments and scattered droplets drift above the leading edge.
    mist.style.transform = `translateY(${y - 30 + leading * 0.31}px)`;
    ctx.clearRect(0, 0, bounds.width, 48);
    const t = (now - start) / 150;
    ctx.save();
    ctx.translate(x, 30);
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = glow;
    ctx.fillRect(-12, -12, 24, 24);
    ctx.restore();
    ctx.fillStyle = ink;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 0.85;
    for (let k = 0; k < 2; k++) {
      const curl = Math.sin(t + k * 2.4) * 6;
      ctx.globalAlpha = k ? 0.3 : 0.56;
      ctx.beginPath();
      ctx.moveTo(x, 30);
      ctx.bezierCurveTo(x - 16, 30 + curl, x - 30, 32 - curl, x - 53, 30 + curl * 0.5);
      ctx.stroke();
    }
    for (let i = 0; i < 26; i++) {
      const age = (i * 0.618 + t * 0.19) % 1;
      ctx.globalAlpha = (1 - age) ** 1.5;
      ctx.beginPath();
      const drift = 30 + age * (13 * Math.sin(i * 7 + t) - 8);
      ctx.arc(x - age * 76, drift, 0.55 + (i % 4) * 0.25, 0, 2 * Math.PI);
      ctx.fill();
    }
    frame = requestAnimationFrame(draw);
  }
  draw(start);
  return finish;
}
