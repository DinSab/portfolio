import { project, type City, type Point } from './journey';
import { paintCity, height, width, type Light, type Weather } from './miniature';
import { drawFleet, drawLabels, locate, type Fleet, type Hit } from './fleet';

type Options = {
  weather: Weather;
  light: Light;
  playing: boolean;
  following: boolean;
  covered: boolean;
  fleet: Fleet;
};
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

// Stable positions independent of the viewport size keep snow from forming
// conspicuous rows on particular screen widths.
const drops = Array.from({ length: 680 }, (_, index) => {
  const fraction = (v: number) => v - Math.floor(v);
  return {
    x: fraction(Math.sin(index * 78.233) * 43758.5453),
    y: fraction(Math.sin(index * 12.9898) * 32719.341),
    speed: 0.6 + ((index * 31) % 47) / 52,
  };
});

function precipitation(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number,
  weather: Weather,
  dark: boolean,
) {
  if (weather === 'dry') return;
  const snow = weather === 'snow';
  c.beginPath();
  const count = Math.min(drops.length, Math.floor((w * h) / (snow ? 1550 : 890)));
  for (let i = 0; i < count; i++) {
    const drop = drops[i];
    const speed = drop.speed;
    const y = ((drop.y * (h + 40) + time * (snow ? 41 : 390) * speed) % (h + 40)) - 20;
    const drift = snow ? Math.sin(i + time * 0.9) * 13 - y * 0.08 : -y * 0.25;
    const x = (((1 + drop.x) * (w + 60) + drift) % (w + 60)) - 30;
    c.moveTo(x, y);
    if (snow) c.arc(x, y, 1.9 * speed, 0, 2 * Math.PI);
    else c.lineTo(x + 3 * speed, y - 12 * speed);
  }
  if (snow) {
    c.fillStyle = '#fffef4ed';
    c.fill();
  } else {
    c.lineWidth = 1.25;
    c.strokeStyle = dark ? '#baddfda6' : '#46658488';
    c.stroke();
  }
}

export function createScene(
  canvas: HTMLCanvasElement,
  labels: HTMLElement[],
  city: City,
  choose: (id: string) => void,
  releaseFollow: () => void,
) {
  const pen = canvas.getContext('2d');
  if (!pen) throw new Error('Canvas unavailable');
  const c = pen;
  const anchors: Point[] = [
    project(-270, 148),
    project(167, -184),
    project(-49, -184),
    project(208, 184, 10),
  ];
  let hits: Hit[] = [];
  const find = (x: number, y: number) => {
    const rect = canvas.getBoundingClientRect();
    return hits.find((hit) => Math.hypot(hit.x - x + rect.left, hit.y - y + rect.top) < hit.radius);
  };
  let options: Options;
  let surface: HTMLCanvasElement;
  let w = 0,
    h = 0,
    ratio = 1,
    fit = 1;
  let x = 0,
    y = -17,
    zoom = 1,
    targetX = 0,
    targetY = -17,
    targetZoom = 1;
  let previous = 0,
    frame = 0,
    elapsed = 0;
  let drag: { id: number; x: number; y: number; u: number; v: number } | null = null;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const signals = new AbortController();
  const { signal } = signals;

  function wake() {
    if (!frame && options && !document.hidden && !options.covered) frame = requestAnimationFrame(draw);
  }
  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = w * ratio;
    canvas.height = h * ratio;
    fit = Math.min(w / (w < 680 ? 850 : 960), h / 595);
    wake();
  }
  function draw(now: number) {
    frame = 0;
    if (!w || !h || options.covered || document.hidden) return;
    const dt = previous ? Math.min(0.06, (now - previous) / 1000) : 0;
    previous = now;
    if (options.playing) {
      elapsed += dt;
    }
    const fleet = options.fleet;
    const moving = { ...fleet, now: options.playing ? Date.now() / 1000 : fleet.now };
    const here = fleet.selected && locate(fleet.selected, moving, elapsed)?.point;
    if (options.following && here) {
      targetX = here[0];
      targetY = here[1] - 10;
    }
    const ease = reduced.matches || !options.playing ? 1 : 1 - Math.exp(-dt * 6.5);
    x += (targetX - x) * ease;
    y += (targetY - y) * ease;
    zoom += (targetZoom - zoom) * ease;
    const scale = fit * zoom;
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, w, h);
    c.save();
    c.translate(w / 2 - x * scale, h / 2 - y * scale);
    c.scale(scale, scale);
    c.save();
    c.translate(0, 92);
    c.scale(1, 0.44);
    const shadow = c.createRadialGradient(0, 0, 0, 0, 0, 484);
    shadow.addColorStop(0, '#231b19a0');
    shadow.addColorStop(0.76, '#261c1750');
    shadow.addColorStop(1, '#211a1400');
    c.fillStyle = shadow;
    c.fillRect(-490, -490, 980, 980);
    c.restore();
    c.drawImage(surface, -width / 2, -height / 2 - 10, width, height);
    const dark = !options.light.bright;
    const vehicles = drawFleet(c, moving, scale, elapsed, dark);
    c.restore();
    precipitation(c, w, h, elapsed, options.weather, dark);
    const screen = ([a, b]: Point): Point => [w / 2 + (a - x) * scale, h / 2 + (b - y) * scale];
    hits = drawLabels(c, vehicles, moving, screen, w, h, labels, anchors);
    if (options.playing) wake();
  }
  function overview() {
    targetX = 0;
    targetY = -17;
    targetZoom = 1;
    if (options.following) releaseFollow();
    wake();
  }
  function zoomBy(amount: number) {
    targetZoom = clamp(targetZoom * amount, 1, 4.5);
    if (targetZoom === 1) overview();
    wake();
  }
  function jump(i: number) {
    if (options.following) releaseFollow();
    const [u, v] = anchors[i];
    targetX = u;
    targetY = v;
    targetZoom = 2.65;
    wake();
  }
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, u: x, v: y };
    },
    { signal },
  );
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (!drag) {
        if (e.pointerType === 'mouse')
          canvas.style.cursor = find(e.clientX, e.clientY) ? 'pointer' : 'grab';
        return;
      }
      if (e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) < 4) return;
      if (options.following) releaseFollow();
      targetX = clamp(drag.u - dx / (fit * zoom), -371, 371);
      targetY = clamp(drag.v - dy / (fit * zoom), -226, 185);
      wake();
    },
    { signal },
  );
  canvas.addEventListener(
    'pointerup',
    (e) => {
      if (!drag || drag.id !== e.pointerId || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5)
        return;
      const hit = find(e.clientX, e.clientY);
      if (hit) choose(hit.ride.id);
    },
    { signal },
  );
  canvas.addEventListener(
    'lostpointercapture',
    () => {
      drag = null;
    },
    { signal },
  );
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      zoomBy(Math.exp(clamp(-e.deltaY * 0.002, -0.38, 0.38)));
    },
    { signal, passive: false },
  );
  canvas.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Home') overview();
      else if (e.key === '+' || e.key === '=') zoomBy(1.4);
      else if (e.key === '-') zoomBy(1 / 1.4);
      else if (e.key.startsWith('Arrow')) {
        if (options.following) releaseFollow();
        targetX = clamp(
          targetX + Number(e.key === 'ArrowRight') * 36 - Number(e.key === 'ArrowLeft') * 36,
          -371,
          371,
        );
        targetY = clamp(
          targetY + Number(e.key === 'ArrowDown') * 36 - Number(e.key === 'ArrowUp') * 36,
          -226,
          185,
        );
        wake();
      } else return;
      e.preventDefault();
    },
    { signal },
  );
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  document.addEventListener(
    'visibilitychange',
    () => {
      previous = 0;
      wake();
    },
    { signal },
  );
  resize();

  return {
    jump,
    overview,
    zoomBy,
    update(next: Options) {
      const key = (l: Light) => [l.bright, Math.round(l.warmth * 10), Math.round(l.west * 10)].join('/');
      if (!surface || key(next.light) !== key(options.light) || next.weather !== options.weather) {
        surface = paintCity(city, next.light, next.weather, w < 540 ? 2 : 3);
      }
      if (next.following && !options?.following) targetZoom = w < 540 ? 3.15 : 2.6;
      if (
        options?.following &&
        !next.following &&
        !next.fleet.rides.some((r) => r.id === options.fleet.selected?.id)
      ) {
        targetX = 0;
        targetY = -17;
        targetZoom = 1;
      }
      if (options?.playing !== next.playing || options?.covered !== next.covered) previous = 0;
      options = next;
      wake();
    },
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      signals.abort();
    },
  };
}
