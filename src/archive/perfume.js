import * as T from 'three';
import { flacon } from './flacon';
import { summer } from './season';
import { reservoir } from './tide';
export const smooth = (a, b, x) => {
  let f = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return f * f * (3 - 2 * f);
};
function seed(n = 499) {
  return () => {
    n = (Math.imul(1664525, n) + 1013904223) | 0;
    return (n >>> 0) / 4294967296;
  };
}
const vs = `
uniform vec2 source,size;
uniform float panelX;
uniform float age,exitMode,density;
attribute vec4 salt;
varying float alpha, heat,soft;
void main(){
 float a=salt.x,b=salt.y,c=salt.z,d=salt.w;
 vec2 end=position.xy;
 float g=position.z;
 float h=age-.12-.32*pow(c,2.);
 float speed=1.-exp(-3.55*max(0.,h));
 float p=smoothstep(.23+.21*b,1.045+.29*d,h);

 // Follow the side panel on desktop. A full-width panel receives a vertical spray.
 vec2 heading=panelX>=0.?normalize(vec2(panelX-source.x,size.y*.33)):normalize(vec2((size.x*.5-source.x)*.56,size.y*.66));
 vec2 right=vec2(heading.y,-heading.x);
 float spread=(a-.5)*(.26+b*b*1.67)+.19*sin(5.*c+2.*speed);
 float radius=min(size.x*.81,size.y*.94);
 vec2 jet=heading*cos(spread)+right*sin(spread);
 vec2 mist=source+radius*jet*speed*(.05+.64*sqrt(d));
 float wave=6.28*a+7.*speed+3.*c;
 mist+=right*radius*speed*speed*(.15*sin(wave+5.*d)+.082*sin(wave*2.+h*2.)+.16*(c-.5));
 mist.y+=radius*speed*speed*(.079*cos(wave+3.*b)-.16*h);
 vec2 curve=vec2(-sin(wave),cos(wave))*.075*radius;
 vec2 loc=mix(mist,end,p)+curve*(4.*p*(1.-p));
 float mag=1.04+pow(b,8.)*1.44+.35*a;
 float air=smoothstep(0.,.11,h)*(1.-smoothstep(1.1+.14*c,1.65+.22*d,h));
 float veil=smoothstep(.0,.1,h)*(1.-smoothstep(.38,.98,h));
 alpha=air*(.3+.64*a)*(.65+.35*g);
 if(g<.1){loc=mist;alpha=veil*(.07+.34*b);mag*=1.44;}
 if(exitMode>.5){
   // New motion field. The origin is always a point on the type or the glass.
   float t=max(.0,age-.3*c);
   float rise=t*(.18+.38*b);
   vec2 breeze=vec2(.065+.45*(a-.5)+.29*sin(5.5*d+end.y*.008+1.83*t),-.04-.51*c);
   vec2 curl=vec2(sin(end.y*.018+4.*c+2.7*t),cos(end.x*.016+4.*a-2.4*t));
   loc=end+radius*(breeze*t+curl*rise*.48+vec2(.034*t*t,-.142*t*t));
   alpha=smoothstep(0.,.13,t)*(1.-smoothstep(.09+.26*b,.64+1.12*d,t))*(.2+.72*a);
   mag*=1.-.55*smoothstep(.24,1.65,t);
 }
 heat=d;soft=pow(b,18.);
 gl_PointSize=clamp(mag*density*(1.+1.5*soft),1.,14.);
 gl_Position=vec4(2.*loc.x/size.x-1.,1.-2.*loc.y/size.y,0.,1.);
}`;
const fs = `
varying float alpha,heat,soft;
uniform float summer;
void main(){
 vec2 p=(gl_PointCoord-.5)*2.;
 float f=dot(p,p);
 float core=1.-smoothstep(.03,1.,f);
 vec3 rgb=mix(vec3(1.,.42,.092),vec3(1.,.95,.78),heat);
 if(summer>.5)rgb=mix(vec3(.022,.35,.39),vec3(.98,.33,.06),smoothstep(.46,.54,heat));
 gl_FragColor=vec4(rgb,alpha*mix(core,exp(-f*3.8),soft));
}`;
export function optics(img, host) {
  const gl = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  const layer = gl.domElement;
  layer.id = 'fx';
  layer.setAttribute('aria-hidden', 'true');
  host.append(layer);
  gl.autoClear = false;
  // The overlay clears manually, before the first render pass. Set its alpha explicitly.
  gl.setClearColor(0x000000, 0);
  gl.getContext().clearColor(0, 0, 0, 0);
  const model = new T.Scene(),
    cam = new T.PerspectiveCamera(30, 1, 0.1, 40),
    cloud = new T.Scene();
  const { root, pump, common, emitter } = flacon(false, img);
  const water = reservoir(common.swirl.value);
  model.add(root);
  const uni = {
    summer,
    panelX: { value: -1 },
    age: { value: 0 },
    density: { value: 1 },
    exitMode: { value: 0 },
    size: { value: new T.Vector2() },
    source: { value: new T.Vector2() },
  };
  const seeds = new T.BufferGeometry(),
    count = 16000,
    salt = new Float32Array(4 * count),
    vertices = new Float32Array(3 * count),
    rnd = seed();
  for (let i = 0; i < salt.length; i++) salt[i] = rnd();
  seeds.setAttribute('position', new T.BufferAttribute(vertices, 3));
  seeds.setAttribute('salt', new T.BufferAttribute(salt, 4));
  const spray = new T.Points(
    seeds,
    new T.ShaderMaterial({
      uniforms: uni,
      vertexShader: vs,
      fragmentShader: fs,
      depthWrite: false,
      depthTest: false,
      transparent: true,
    }),
  );
  spray.frustumCulled = false;
  cloud.add(spray);
  const pulse = { v: { value: 0 } };
  const flash = new T.Mesh(
    new T.PlaneGeometry(0.92, 0.92),
    new T.ShaderMaterial({
      uniforms: pulse,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader:
        'varying vec2 a;void main(){a=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'uniform float v;varying vec2 a;void main(){float d=length(a);float hot=exp(-d*8.)+.38*exp(-abs(a.y)*48.-abs(a.x)*10.);gl_FragColor=vec4(1.,.68,.28,v*hot);}',
    }),
  );
  flash.position.z = 0.007;
  emitter.add(flash);
  let width = 0,
    height = 0,
    scale = 0,
    last = 0;
  const origin = new T.Vector3();
  function layout(rect, heading, form) {
    uni.panelX.value = rect.left + rect.width * 0.5;
    const title = document.getElementById('brand'),
      font = getComputedStyle(title),
      r = title.getBoundingClientRect();
    const temp = document.createElement('canvas');
    temp.width = Math.ceil(r.width);
    temp.height = Math.ceil(r.height * 1.15);
    const ink = temp.getContext('2d', { willReadFrequently: true }),
      pixels = [];
    ink.font = font.fontSize + ' Instrument';
    ink.letterSpacing = font.letterSpacing;
    ink.fillText('Sillage', 0, r.height * 0.78);
    if (!temp.width || !temp.height) return;
    const data = ink.getImageData(0, 0, temp.width, temp.height).data;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 108) pixels.push((i - 3) / 4);

    const random = seed(291),
      { left: x, top: y, width: w, height: h } = rect;
    const thin = innerWidth < 650;
    const n = navigator.hardwareConcurrency <= 4 ? 4800 : thin ? 7900 : 14400;
    seeds.setDrawRange(0, n);
    for (let i = 0; i < n; i++) {
      const pick = random(),
        a = random(),
        b = random();
      let z = 1,
        X,
        Y;
      if (pick < 0.38) {
        const d = a * 2 * (h + w),
          r = thin ? 0 : 22;
        const dx = d < w ? d : d < w + h ? w : d < 2 * w + h ? 2 * w + h - d : 0,
          dy = d < w ? 0 : d < w + h ? d - w : d < 2 * w + h ? h : 2 * (w + h) - d;
        const u = Math.max(r, Math.min(w - r, dx)),
          v = Math.max(r, Math.min(h - r, dy)),
          dist = Math.hypot(dx - u, dy - v) || 1;
        X = x + u + (r * (dx - u)) / dist;
        Y = y + v + (r * (dy - v)) / dist;
      } else if (pick < 0.49) {
        const t = a * 6.283;
        X =
          form.left +
          form.width * (0.5 + 0.49 * Math.sign(Math.cos(t)) * Math.pow(Math.abs(Math.cos(t)), 0.5));
        Y =
          form.top +
          form.height * (0.5 + 0.48 * Math.sign(Math.sin(t)) * Math.pow(Math.abs(Math.sin(t)), 0.24));
      } else if (pick < 0.6 && pixels.length) {
        const k = pixels[Math.floor(a * pixels.length)];
        X = r.left + (k % temp.width);
        Y = r.top + Math.floor(k / temp.width);
        z = 0.67;
      } else if (pick < 0.67) {
        X = heading.left + a * heading.width;
        Y = heading.bottom;
      } else {
        X = x + a * w;
        Y = y + b * h;
        z = pick < 0.82 ? 0.25 : 0;
      }
      const jitter = z === 0.67 ? 1.1 : random() ** 4 * 18 + 0.95;
      vertices[i * 3] = X + (random() - 0.5) * jitter;
      vertices[i * 3 + 1] = Y + (random() - 0.5) * jitter;
      vertices[i * 3 + 2] = z;
    }
    seeds.attributes.position.needsUpdate = true;
  }
  function draw({
    rect,
    hover = 0,
    press = 0,
    level,
    age = null,
    leaving = false,
    clock,
    still = false,
    show = 1,
  }) {
    const full = age !== null,
      wide = rect.height > 125;
    const w = full ? innerWidth : Math.ceil(rect.width),
      h = full ? innerHeight : Math.ceil(rect.height);
    if (!w || !h) {
      layer.hidden = true;
      return;
    }
    const dpr = full
      ? Math.min(1.65, Math.max(1.25, devicePixelRatio), Math.sqrt(3200000 / (w * h)))
      : wide
        ? Math.min(2, Math.max(1.35, devicePixelRatio))
        : 3;
    layer.hidden = false;
    const left = full ? 0 : rect.left,
      top = full ? 0 : rect.top;
    if (width !== w || height !== h || scale !== dpr) {
      width = w;
      height = h;
      scale = dpr;
      gl.setDrawingBufferSize(w, h, scale);
      layer.style.width = w + 'px';
      layer.style.height = h + 'px';
    }
    layer.style.left = left + 'px';
    layer.style.top = top + 'px';
    layer.style.opacity = show;
    const dt = Math.min(0.05, Math.max(0, clock - last));
    last = clock;
    const lift = still ? 0 : Math.sin(clock * 1.43) * 0.015 + 0.026 * hover;
    root.rotation.y = still ? 0 : 0.065 * Math.sin(clock * 0.88) + hover * 0.15;
    root.position.y = lift;
    pump.position.y = -press * 0.144;
    pulse.v.value = still
      ? 0.18
      : 0.14 + 0.35 * Math.pow(0.5 + 0.5 * Math.sin(clock * 2), 4) + 0.35 * hover + 0.68 * press;
    common.clock.value = clock;
    common.lift.value = pump.position.y;
    common.fillLevel.value = level;
    water(root.rotation.y * 0.8, 0, press, dt, still);
    cam.aspect = rect.width / rect.height;
    cam.position.set(0, 2.5, 7.96 - hover * 0.46);
    cam.lookAt(0, 1.88, 0);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    root.updateMatrixWorld();
    common.eye.value.copy(cam.position);
    root.worldToLocal(common.eye.value);
    gl.clear();
    if (show > 0.01) {
      gl.setViewport(rect.left - left, h - rect.bottom + top, rect.width, rect.height);
      gl.render(model, cam);
    }
    if (full) {
      emitter.getWorldPosition(origin);
      origin.project(cam);
      uni.source.value.set(
        rect.left + rect.width * (1 + origin.x) * 0.5,
        rect.top + rect.height * (1 - origin.y) * 0.5,
      );
      uni.size.value.set(w, h);
      uni.density.value = dpr;
      uni.age.value = age;
      uni.exitMode.value = leaving ? 1 : 0;
      gl.setViewport(0, 0, w, h);
      gl.render(cloud, cam);
    }
  }
  return { layout, draw, layer };
}
// A scatter of luminous grains along offset parametric curves. Rebuilt only on resize or edition change.
export function engrave(canvas) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  const ratio = Math.min(2, Math.sqrt(3600000 / (w * h)));
  canvas.width = w * ratio;
  canvas.height = h * ratio;
  const ctx = canvas.getContext('2d'),
    random = seed(181);
  ctx.scale(ratio, ratio);
  const day = summer.value;
  const colors = day
    ? ['#12585c', '#bc4a21', '#bf682e', '#16747c']
    : ['#f3a353', '#ffdc9d', '#ffecc7', '#bc723d'];
  const radius = Math.min(w * 0.32, h * 0.204),
    x = w * 0.94,
    y = h * 0.169;
  ctx.translate(x, y);
  function point(t, s) {
    const b = s * Math.PI * 2,
      a = t * Math.PI * 2;
    const r = (0.68 + 0.31 * Math.sin(2 * a + b * 0.48)) * (0.76 + 0.22 * s);
    const theta = a + s * 0.46;
    return [
      r * Math.cos(theta) * 1.32 - 0.32 * Math.sin(b + a),
      r * Math.sin(theta) * 0.91 + 0.34 * Math.cos(2 * a + b),
    ];
  }
  ctx.lineWidth = 0.48;
  const n = 18500;
  for (let k = 0; k < 38; k++) {
    ctx.beginPath();
    for (let i = 0; i <= 360; i++) {
      const [a, b] = point(i / 360, k / 38);
      ctx.lineTo(a * radius, b * radius);
    }
    ctx.globalAlpha = k % 6 === 0 ? 0.32 : 0.095;
    ctx.strokeStyle = colors[k % 4];
    ctx.stroke();
  }
  for (let j = 0; j < n; j++) {
    const t = random(),
      s = random(),
      [a, b] = point(t, s);
    const fuzz = 0.006 + 0.25 * random() ** 5,
      X = (a + fuzz * (random() - 0.5)) * radius,
      Y = (b + fuzz * (random() - 0.5)) * radius;
    const fade = smooth(0.43, 1.0, (X + x) / w);
    ctx.fillStyle = colors[Math.floor(random() * 4)];
    ctx.globalAlpha = fade * (0.07 + random() ** 2 * 0.72);
    const r = (0.34 + random() ** 18 * 1.54) * Math.min(1, radius / 160 + 0.3);
    ctx.fillRect(X, Y, r, r);
  }
}
