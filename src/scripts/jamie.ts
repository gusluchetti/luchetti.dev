import { S } from '../lib/settings';
import { metal } from '../lib/metal';
import { palette } from '../lib/palette';
import { BAYER, TAU, css, oklch, seeded } from '../lib/util';
import { navigate } from 'astro:transitions/client';
import { currentSeed, onReroll, reroll } from './seed';

/* Jamie: a 3D body, ray-marched in one fragment shader at dot resolution and shaded as satin metal.
   He is composited into the portrait canvas every frame, over a backdrop in the ground's metal. */
const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uRes; uniform sampler2D uBayer;
uniform vec3 uShade,uInk,uTint,uLight;   // his ramp: dark, mid, light; lamp direction
uniform vec2 uH,uC,uP;        // head, chest, pelvis
uniform vec4 uHands,uFeet;    // left xy, right xy
uniform vec3 uHeadR;          // head radius x, y, roll
uniform vec4 uTorso;          // chest radius, hip radius, shoulder half-width, hip half-width
uniform vec4 uLimb;           // arm radius, leg radius, body roundness, shoulder roundness
uniform float uExt,uRim,uTones;
vec3 hc,rh,cc,pc,sL,sR,aL,aR,hL,hR,fL,fR;
vec2 rot(vec2 v,float a){ float c=cos(a),s=sin(a); return vec2(c*v.x-s*v.y,s*v.x+c*v.y); }
float dot2(vec3 v){ return dot(v,v); }
float sdCone(vec3 p,vec3 a,vec3 b,float r1,float r2){      // a capsule with a different radius at each end
  vec3 ba=b-a; float l2=max(dot(ba,ba),1e-4), rr=r1-r2, a2=l2-rr*rr, il2=1./l2;
  vec3 pa=p-a; float y=dot(pa,ba), z=y-l2, x2=dot2(pa*l2-ba*y), y2=y*y*l2, z2=z*z*l2;
  float k=sign(rr)*rr*rr*x2;
  if(sign(z)*a2*z2>k) return sqrt(x2+z2)*il2-r2;
  if(sign(y)*a2*y2<k) return sqrt(x2+y2)*il2-r1;
  return (sqrt(x2*a2*il2)+y*rr)*il2-r1;
}
float sdEll(vec3 p,vec3 r){ float k0=length(p/r),k1=length(p/(r*r)); return k0*(k0-1.)/max(k1,1e-4); }
float smin(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
float sdHead(vec3 p){ vec3 q=p-hc; q.xy=rot(q.xy,-uHeadR.z); return sdEll(q,rh); }
float sdBody(vec3 p){
  vec2 ax=cc.xy-pc.xy; float al=max(length(ax),1e-3); vec2 u=ax/al, r=vec2(u.y,-u.x);
  float lo=-uTorso.y*.8, hi=al+uTorso.x*.6, hl=(hi-lo)*.5;
  vec2 lp=vec2(dot(p.xy-pc.xy,r),dot(p.xy-pc.xy,u));                     // torso frame: across, along
  float up=clamp((lp.y-lo)/(hi-lo),0.,1.), w=mix(uTorso.y,uTorso.x,up);  // hips up to shoulders
  float rr=min(mix(uLimb.z*min(uTorso.x,uTorso.y),uLimb.w*uTorso.x,smoothstep(.35,.9,up)),hl*.95);   // corner radius: body roundness below, shoulder roundness on top
  vec3 q=vec3(abs(lp.x)-w+rr,abs(lp.y-(lo+hi)*.5)-hl+rr,abs(p.z)-.26+min(rr,.24));
  float d=length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-rr;            // torso: a rounded block
  d=smin(d,sdCone(p,sL,aL,uLimb.x,uLimb.x*1.3),.07); d=smin(d,sdCone(p,sR,aR,uLimb.x,uLimb.x*1.3),.07);   // arms end in mitts
  d=smin(d,sdCone(p,hL,fL,uLimb.y,uLimb.y*1.3),.06); d=smin(d,sdCone(p,hR,fR,uLimb.y,uLimb.y*1.3),.06);   // legs end in feet
  return d;
}
float map(vec3 p){ return min(sdHead(p),sdBody(p)); }
vec3 satin(vec3 n,float b){                                 // one hue in a ramp of values, under a soft wide lamp
  float w=clamp((dot(n,uLight)+.8)/1.8,0.,1.), v=pow(w*w*(3.-2.*w),1.7);  // the light wraps around him: no hot spot, no reflection
  float far=clamp(dot(n.xy,-normalize(uLight.xy+vec2(1e-4))),0.,1.);
  v=mix(v,max(v,.62),.2*far*far*n.z);                                     // a little light pooling on the far side
  float N=uTones-1., t=v*N, f=floor(t), q=(f+step(b,t-f))/N;              // a few values, dithered into each other
  vec3 c=q<.5?mix(uShade,uInk,q*2.):mix(uInk,uTint,q*2.-1.);
  return mix(c,mix(uTint,vec3(1.),.6),step(.5,uRim*1.2*smoothstep(.55,.8,1.-n.z)*smoothstep(.15,.7,far)));   // rim: one thin line of light on the far edge
}
void main(){
  vec2 uv=(gl_FragCoord.xy/uRes*2.-1.)*uExt;
  float b=texture2D(uBayer,gl_FragCoord.xy/8.).r;
  vec2 up=uC-uP; up=length(up)>1e-3?normalize(up):vec2(0.,1.); vec2 rt=vec2(up.y,-up.x);
  pc=vec3(uP,0.); cc=vec3(uC,0.); rh=vec3(uHeadR.xy,uHeadR.y); hc=vec3(uH,.08);
  sL=vec3(uC-rt*uTorso.z-up*.03,0.); sR=vec3(uC+rt*uTorso.z-up*.03,0.);
  aL=vec3(uHands.xy,.1); aR=vec3(uHands.zw,.1);
  hL=vec3(uP-rt*uTorso.w,0.); hR=vec3(uP+rt*uTorso.w,0.);
  fL=vec3(uFeet.xy,.04); fR=vec3(uFeet.zw,.04);

  vec3 p=vec3(uv,2.5); bool hit=false; float t=0.;
  for(int i=0;i<48;i++){ p=vec3(uv,2.5-t); float d=map(p); if(d<.004){ hit=true; break; } t+=d*.7; if(t>5.) break; }
  vec4 col=vec4(0.);
  if(hit){
    vec2 e=vec2(.012,-.012);
    vec3 n=normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));
    col=vec4(satin(n,b),1.);
  }
  gl_FragColor=col;
}`;

const guy = document.querySelector<HTMLElement>('#guy')!, canvas = guy.querySelector('canvas')!;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const N = Math.round(S.portrait / S.dot);   // the portrait's side, in dots

const glCanvas = document.createElement('canvas');
glCanvas.width = glCanvas.height = N;
const gl = glCanvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
const U: Record<string, WebGLUniformLocation | null> = {};

/* The shader is compiled off the main thread where the browser can (it takes a while on some GPUs), so the page
   never waits on it: until it is ready the still picture behind the canvas shows. */
function build(gl: WebGLRenderingContext, ready: () => void) {
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  const shader = (type: number, src: string) => {
    const o = gl.createShader(type)!;
    gl.shaderSource(o, src); gl.compileShader(o);
    return o;
  };
  const prog = gl.createProgram()!, frag = shader(gl.FRAGMENT_SHADER, FRAG);
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, 'attribute vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }'));
  gl.attachShader(prog, frag);
  gl.bindAttribLocation(prog, 0, 'a'); gl.linkProgram(prog);
  const finish = () => {
    if (parallel && !gl.getProgramParameter(prog, parallel.COMPLETION_STATUS_KHR)) { requestAnimationFrame(finish); return; }
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.error(gl.getShaderInfoLog(frag) || gl.getProgramInfoLog(prog)); return; }
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 8, 8, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, new Uint8Array(BAYER.map((v) => Math.round(v * 255))));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    for (const n of ['uRes', 'uBayer', 'uShade', 'uInk', 'uTint', 'uLight', 'uH', 'uC', 'uP', 'uHands', 'uFeet', 'uHeadR', 'uTorso', 'uLimb', 'uExt', 'uRim', 'uTones']) U[n] = gl.getUniformLocation(prog, n);
    gl.uniform1i(U.uBayer, 0);
    gl.viewport(0, 0, N, N); gl.uniform2f(U.uRes, N, N);
    gl.uniform1f(U.uRim, S.jamieRim); gl.uniform1f(U.uTones, S.tones);
    ready();
  };
  requestAnimationFrame(() => setTimeout(finish));   // after the page's first paint
}

/* His build, in body units. k turns units into pixels. */
const CHEST = 0.36, HIP = 0.182, LIMB = 1.05;
const B = {
  k: S.jamieSize / 2.5, hx: 0.4, hy: 0.368, chest: CHEST, hip: HIP, torso: 0.273, arm: 0.315, leg: 0.54, armR: 0.1 * LIMB, legR: 0.12 * LIMB,
  shW: CHEST - 0.05 * LIMB, hipW: HIP * 0.62, neck: CHEST * 0.6 + 0.05 + 0.368, round: 0.4, shoulder: 0.7,
};
/* Standing, seen from the front: joints measured from the point under him. */
function pose(lookX: number, breath: number) {
  const a = 0.22, fy = B.legR * 1.3, Py = fy + B.leg, Cy = Py + B.torso + breath, sy = Cy - 0.03, cx = lookX * 0.03;
  return {
    P: [0, Py], C: [cx, Cy], H: [lookX * 0.09, Cy + B.neck + breath * 1.5], fL: [-B.hipW, fy], fR: [B.hipW, fy],
    hL: [cx - B.shW - Math.sin(a) * B.arm, sy - Math.cos(a) * B.arm], hR: [cx + B.shW + Math.sin(a) * B.arm, sy - Math.cos(a) * B.arm],
  };
}

const portrait = canvas.getContext('2d')!, backdrop = document.createElement('canvas');
backdrop.width = backdrop.height = canvas.width = canvas.height = N;
let kept: number[] = [0, 0];   // where he was looking on the last page
try { const l = JSON.parse(sessionStorage.getItem('guy')!).look; if (l.length === 2 && l.every(Number.isFinite)) kept = l; } catch {}
const BLINK = 0.1;   // seconds, lids down and up again
const eye = { look: kept, blink: 0, blinkAt: 2, breath: 0, ptr: null as number[] | null, moved: 0, t: 0, last: '', color: '#000', gaze: [0, 0], gazeAt: 0, napAt: 0, napFor: 0 };

/* Dress him and his backdrop from the seed: his whole body is one ramp, dark to mid to light, lit from the front;
   behind him, soft seeded pools of light in the ground's few dithered values. */
function dress() {
  const seed = currentSeed(), P = palette(seed), ch = 0.2 * Math.min(1.3, S.accent) * (0.5 + 0.5 * P.chroma), ll = Math.hypot(0.34, 0.38, 0.86);
  gl!.uniform3fv(U.uShade, oklch(0.3, ch * 0.8, P.body)); gl!.uniform3fv(U.uInk, oklch(0.64, ch * 1.15, P.body)); gl!.uniform3fv(U.uTint, oklch(0.88, ch * 0.55, P.body));
  gl!.uniform3f(U.uLight, (0.34 * P.flip) / ll, 0.38 / ll, 0.86 / ll);
  eye.color = css(oklch(0.15, 0.03, P.body));

  const M = metal(P.base, P.chroma), r = seeded(seed + '|backdrop'), g = backdrop.getContext('2d')!;
  const pools = Array.from({ length: 5 }, () => ({ x: r(), y: r(), s: 0.18 + r() * 0.3, w: 0.25 + r() * 0.45 })), ph = [r() * TAU, r() * TAU];
  const img = g.createImageData(N, N), d = img.data;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let u = (i + 0.5) / N, v = (j + 0.5) / N; u += 0.05 * Math.sin(v * 9 + ph[0]); v += 0.05 * Math.sin(u * 8 + ph[1]);
    let q = 0.06; for (const p of pools) q += p.w * Math.exp(-((u - p.x) ** 2 + (v - p.y) ** 2) / (p.s * p.s));
    const t = Math.min(1, q) * 0.7 * (M.N - 1), f = Math.floor(t), k = M.tones[Math.min(M.N - 1, t - f > BAYER[(j & 7) * 8 + (i & 7)] ? f + 1 : f)], o = (j * N + i) * 4;
    d[o] = k[0]; d[o + 1] = k[1]; d[o + 2] = k[2]; d[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  paint();
}

function paint() {
  const p = pose(eye.look[0], eye.breath), ext = S.portrait / (2 * B.k);
  const cy = p.H[1] + B.hy + ext * (2 * S.portraitTop - 1), at = (j: keyof typeof p) => [p[j][0], p[j][1] - cy];
  gl!.uniform1f(U.uExt, ext);
  gl!.uniform2fv(U.uH, at('H')); gl!.uniform2fv(U.uC, at('C')); gl!.uniform2fv(U.uP, at('P'));
  gl!.uniform4f(U.uHands, at('hL')[0], at('hL')[1], at('hR')[0], at('hR')[1]); gl!.uniform4f(U.uFeet, at('fL')[0], at('fL')[1], at('fR')[0], at('fR')[1]);
  gl!.uniform3f(U.uHeadR, B.hx, B.hy, eye.look[0] * 0.06);
  gl!.uniform4f(U.uTorso, B.chest, B.hip, B.shW, B.hipW);
  gl!.uniform4f(U.uLimb, B.armR, B.legR, B.round, B.shoulder);
  gl!.clearColor(0, 0, 0, 0); gl!.clear(gl!.COLOR_BUFFER_BIT); gl!.drawArrays(gl!.TRIANGLES, 0, 3);
  portrait.imageSmoothingEnabled = false;
  portrait.drawImage(backdrop, 0, 0);
  portrait.drawImage(glCanvas, 0, 0);

  /* His eyes are drawn straight onto the dot grid as a mirrored pair. Left to the shader, two eyes a dot or two
     wide land on the grid differently and come out slanted, which reads as a scowl. */
  const dots = N / (2 * ext), hx = B.hx * dots, hy = B.hy * dots, yaw = eye.look[0] * 0.5, pitch = eye.look[1] * 0.45;
  const mid = Math.round(N / 2 + at('H')[0] * dots + 0.937 * Math.sin(yaw) * hx);   // the line between his eyes, on a dot boundary
  const ey = N / 2 - at('H')[1] * dots - (0.094 * Math.cos(pitch) + 0.937 * Math.cos(yaw) * Math.sin(pitch)) * hy;
  const w = Math.max(1, Math.round(0.23 * hx)), h = Math.max(1, Math.round(0.3 * hy * (1 - 0.88 * eye.blink)));
  const gap = Math.max(1, Math.round(0.337 * Math.cos(yaw) * hx - w / 2)), y0 = Math.round(ey - h / 2);   // dots between the midline and each eye
  portrait.fillStyle = eye.color;
  for (const x0 of [mid - gap - w, mid + gap]) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const dx = ((i + 0.5) / w) * 2 - 1, dy = ((j + 0.5) / h) * 2 - 1;
    if (w < 3 || h < 3 || dx * dx + dy * dy <= 1.15) portrait.fillRect(x0 + i, y0 + j, 1, 1);   // a small rounded dot once there is room for one
  }
}

/* Checked on every frame the screen shows: he breathes, blinks and watches the pointer (or wherever a finger last pressed).
   Left alone he looks around on his own, a glance at a time, and now and then shuts his eyes for a moment. */
function tick(ms: number) {
  requestAnimationFrame(tick);
  if (document.hidden) return;
  const r = guy.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
  const t = ms / 1000, dt = Math.min(0.05, t - (eye.t || t)); eye.t = t;
  if (t >= eye.blinkAt + BLINK) eye.blinkAt = t + 2 + Math.random() * 4;
  const bu = (t - eye.blinkAt) / BLINK; eye.blink = bu > 0 && bu < 1 ? Math.sin(Math.PI * bu) : 0;   // the lids close and open smoothly
  const cl = (v: number) => Math.max(-1, Math.min(1, v)), idle = !eye.ptr || t - eye.moved > 4;
  if (idle && !still) {
    if (t >= eye.gazeAt) {   // a new place to look, held for a while; often straight ahead
      eye.gaze = Math.random() < 0.3 ? [0, 0] : [(Math.random() * 2 - 1) * 0.8, (Math.random() * 2 - 1) * 0.3];
      eye.gazeAt = t + 1.2 + Math.random() * 2.6;
    }
    if (!eye.napAt || t > eye.napAt + eye.napFor) { eye.napAt = t + 9 + Math.random() * 14; eye.napFor = 1.4 + Math.random() * 1.8; }
    const n = t - eye.napAt;   // eyes shut: down in a quarter second, up again as slowly
    if (n > 0) eye.blink = Math.max(eye.blink, Math.min(1, n / 0.25, (eye.napFor - n) / 0.25));
  } else eye.napAt = 0;   // anything happening wakes him, and the wait starts over
  const want = idle ? (still ? [0, 0] : eye.gaze) : [cl((eye.ptr![0] - r.left - r.width / 2) / 260), cl((r.top + r.height / 2 - eye.ptr![1]) / 260)];
  const ease = 1 - Math.exp(-dt * (idle ? 5 : 9));   // a glance of his own is slower than following something
  eye.look[0] += (want[0] - eye.look[0]) * ease; eye.look[1] += (want[1] - eye.look[1]) * ease;
  eye.breath = still ? 0 : Math.sin(t * 2.2) * 0.012;
  /* He is a few dozen dots, so most frames would come out the same picture: draw only when his pose has moved enough to show. */
  const key = [eye.blink * 8, eye.look[0] * 60, eye.look[1] * 60, eye.breath * 250].map(Math.round).join();
  if (key === eye.last) return; eye.last = key;
  paint();
}

/* Without WebGL the canvas stays empty and the still picture behind it shows instead. */
if (!gl) canvas.style.backgroundImage = 'url(/jamie.png)';
if (gl) build(gl, () => {
  for (const type of ['pointermove', 'pointerdown'] as const)   // a finger press counts: he looks at wherever was touched
    addEventListener(type, (e) => { eye.ptr = [e.clientX, e.clientY]; eye.moved = performance.now() / 1000; }, { passive: true });
  onReroll(dress);
  dress();
  requestAnimationFrame(tick);
});

/* One press gets a blink. Two quick presses pick new colors for the whole page. */
/* Away from the home page he is the way back to it, and a press just goes there. */
const atHome = () => location.pathname === '/';
const away = guy.getAttribute('aria-label')!, home = guy.dataset.homeLabel!;
const mark = () => {   // the bar outlives the page under it, so it is brought up to date after every move
  guy.setAttribute('aria-label', atHome() ? home : away);
  for (const a of document.querySelectorAll<HTMLAnchorElement>('.bar nav a')) {
    if (location.pathname.startsWith(a.pathname)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
};
document.addEventListener('astro:page-load', mark);
mark();
/* Every press sends a small hello flying from the pointer: straight out, like a spark, sideways or downward but never up.
   When the press changes the colors, it is a cheer instead: larger, and in the new accent color. */
const HELLOS = ["hi", "hey", "hiya", "sup", "yo", "heya", "hello", "howdy", "ahoy", "wassup", "hi hi", "heyo", "hullo", "greetings", "what's up", "hey hey", "yoo", "hey there", "hi there", "hello there", "well hello", "oh hey", "oh hi", "hiii", "heyyy", "yo yo", "sup sup", "howdy do", "good day", "g'day", "hey you", "hi friend", "hey friend", "hello friend", "hey pal", "hi pal", "hey buddy", "look who it is", "long time", "welcome", "welcome back", "nice to see you", "good to see you", "there you are", "you again", "peekaboo", "boop", "ope", "wotcha", "how do", "top of the morning", "salutations", "hail", "well met", "hi hello", "hello hello", "knock knock", "ello", "ey", "ayy", "ayo", "hey now", "what's good", "what's new", "how's it going", "how goes it", "you rang", "psst", "oh hello", "why hello", "erm..."];
const CHEERS = ["wow", "woo", "ooh", "yay", "cool", "nice", "whoa", "sweet", "neat", "fancy", "lovely", "oooh", "aah", "tada", "bam", "zap", "fresh", "shiny", "pretty", "groovy", "slick", "snazzy", "yes", "dang", "look at that", "new fit", "ooh la la", "woohoo", "yippee", "love it", "so good", "okay!", "ta-da", "kapow", "wowza", "hot", "vibes", "oh nice", "big fan", "that's the one", "bingo bango bongo", "bang!"];
const any = (words: string[]) => words[Math.floor(Math.random() * words.length)];
function spark(e: MouseEvent, cheer = false) {
  const r = guy.getBoundingClientRect(), el = document.createElement('span');
  const [x, y] = e.detail ? [e.clientX, e.clientY] : [r.left + r.width / 2, r.bottom];   // from the keyboard there is no pointer: it leaves from under him
  const angle = Math.random() * Math.PI, far = (cheer ? 64 : 44) + Math.random() * 28;   // 0 is right, a quarter turn is down, a half turn is left
  el.className = cheer ? 'spark cheer' : 'spark'; el.setAttribute('aria-hidden', 'true');
  el.textContent = any(cheer ? CHEERS : HELLOS);
  el.style.left = x + 'px'; el.style.top = y + 'px';
  document.body.append(el);
  const at = (d: number) => `translate(-50%,-50%) translate(${Math.cos(angle) * d}px,${Math.sin(angle) * d}px)`;
  el.animate([{ transform: at(still ? 12 + far : 12), opacity: 1 }, { transform: at(12 + far), opacity: 0 }], { duration: cheer ? 800 : 500, easing: 'linear' }).onfinish = () => el.remove();
}

/* One press: on the home page a hello, anywhere else the way home. Two quick presses, on any page: new colors and
   a cheer, and nothing else. A single press waits a moment to see whether a second one is coming. */
const PAIR = 260;   // ms
let waiting = 0;
function single(e: MouseEvent) { if (atHome()) spark(e); else navigate('/'); }
guy.addEventListener('click', (e) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;   // opening home in a new tab is left alone
  e.preventDefault();
  eye.blinkAt = performance.now() / 1000;
  if (!e.detail) { single(e); return; }   // from the keyboard there is no second press to wait for
  if (waiting) {
    clearTimeout(waiting); waiting = 0;
    if (reroll()) spark(e, true); else if (atHome()) spark(e);   // locked colors stay as they are
    return;
  }
  waiting = window.setTimeout(() => { waiting = 0; single(e); }, PAIR);
});

/* Leaving for another page: keep his picture and where he was looking, so he is there at once on the next one. */
addEventListener('pagehide', () => {
  try { if (gl) sessionStorage.setItem('guy', JSON.stringify({ src: canvas.toDataURL(), look: eye.look })); } catch {}
});
