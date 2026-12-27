/* BARBERX 3D stage — a studio-lit classic barber chair, barber pole and round brass mirror on a marble podium.
   Three.js r160, physically based materials. STATIC: rendered once (and again only on resize) — no animation, no mouse movement.
   The app calls window.BX3D.mount(element) for the hero; if WebGL is unavailable the hero simply keeps its photo. */
import * as THREE from 'three';
import { RoundedBoxGeometry as RB } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

function add(p, g, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; p.add(o); return o; }

function materials(env) {
  return {
    leather: new THREE.MeshPhysicalMaterial({ color: 0x2a1510, roughness: .52, clearcoat: .35, clearcoatRoughness: .45, envMap: env, envMapIntensity: .6 }),
    seam: new THREE.MeshStandardMaterial({ color: 0x1a0c08, roughness: .7 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xf4f4f4, metalness: 1, roughness: .07, envMap: env }),
    brushed: new THREE.MeshStandardMaterial({ color: 0xc9c9c9, metalness: 1, roughness: .3, envMap: env }),
    brass: new THREE.MeshStandardMaterial({ color: 0xd6aa62, metalness: 1, roughness: .2, envMap: env }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x121212, roughness: .85 }),
    skin: new THREE.MeshStandardMaterial({ color: 0xb48a6e, roughness: .72 }),
    hair: new THREE.MeshStandardMaterial({ color: 0x17110d, roughness: .6 }),
    cape: new THREE.MeshPhysicalMaterial({ color: 0x1b1c22, roughness: .5, sheen: .6, sheenColor: 0x555a66, side: THREE.DoubleSide, envMap: env, envMapIntensity: .4 }),
    shirt: new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: .8 }),
    pants: new THREE.MeshStandardMaterial({ color: 0x2b2c33, roughness: .85 }),
    apron: new THREE.MeshPhysicalMaterial({ color: 0x3a2418, roughness: .55, clearcoat: .2, envMap: env, envMapIntensity: .4 }),
    shoe: new THREE.MeshStandardMaterial({ color: 0x0f0d0c, roughness: .4 }),
  };
}

/* A classic hydraulic barber chair: chrome base and column, tufted leather seat and back, headrest, armrests, footrest. */
function makeChair(M) {
  const g = new THREE.Group();
  const base = new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(.56, 0), new THREE.Vector2(.58, .02), new THREE.Vector2(.55, .05), new THREE.Vector2(.2, .09), new THREE.Vector2(.12, .12), new THREE.Vector2(0, .12)], 64);
  add(g, base, M.chrome);
  for (let i = 0; i < 6; i++) add(g, new THREE.TorusGeometry(.105, .018, 10, 40), M.rubber, 0, .15 + i * .035, 0).rotation.x = Math.PI / 2; // hydraulic boot
  add(g, new THREE.CylinderGeometry(.075, .075, .2, 32), M.chrome, 0, .45, 0);
  add(g, new RB(.5, .06, .46, 3, .02), M.brushed, 0, .56, 0);
  const pedal = add(g, new RB(.22, .025, .06, 2, .01), M.chrome, .32, .1, .18); pedal.rotation.y = -.5;

  // seat with piping
  const seat = add(g, new RB(.74, .17, .7, 5, .07), M.leather, 0, .67, 0);
  add(g, new THREE.TorusGeometry(.33, .01, 6, 60), M.seam, 0, .755, 0).rotation.x = Math.PI / 2;
  seat.scale.z = 1;

  // backrest (tilted) with tufting buttons and seams
  const back = new THREE.Group(); back.position.set(0, .74, -.31); back.rotation.x = -.16; g.add(back);
  add(back, new RB(.7, .82, .16, 5, .07), M.leather, 0, .41, 0);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) add(back, new THREE.SphereGeometry(.016, 12, 8), M.seam, (c - 1) * .2, .18 + r * .22, .082);
  for (const x of [-.1, .1]) add(back, new RB(.006, .66, .01, 1, .002), M.seam, x, .41, .081);
  add(back, new RB(.72, .04, .18, 2, .015), M.chrome, 0, .02, 0);
  // headrest on a chrome bar
  add(back, new THREE.CylinderGeometry(.018, .018, .2, 12), M.chrome, 0, .9, -.04);
  add(back, new RB(.4, .16, .12, 4, .06), M.leather, 0, 1.0, -.03);

  // armrests: curved chrome tube supports + leather pads
  for (const s of [1, -1]) {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(s * .33, .6, -.22), new THREE.Vector3(s * .43, .72, -.1), new THREE.Vector3(s * .44, .86, .12), new THREE.Vector3(s * .42, .88, .3)]);
    add(g, new THREE.TubeGeometry(curve, 40, .022, 12, false), M.chrome);
    add(g, new THREE.CylinderGeometry(.018, .018, .3, 12), M.chrome, s * .41, .73, .26);
    add(g, new RB(.12, .07, .6, 3, .03), M.leather, s * .44, .93, .04);
  }
  // footrest
  const foot = new THREE.Group(); foot.position.set(0, .3, .5); g.add(foot);
  add(foot, new RB(.52, .03, .22, 2, .012), M.chrome);
  for (let i = 0; i < 4; i++) add(foot, new RB(.48, .012, .02, 1, .005), M.rubber, 0, .02, -.075 + i * .05);
  for (const s of [1, -1]) { const b = add(g, new THREE.CylinderGeometry(.014, .014, .42, 10), M.chrome, s * .2, .46, .42); b.rotation.x = .62; }
  return g;
}

function makePole(M) {
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 256; const x = cv.getContext('2d'), cols = ['#b8262e', '#f3eee6', '#20408f', '#f3eee6'];
  for (let k = -6; k < 24; k++) { x.fillStyle = cols[((k % 4) + 4) % 4]; const y = k * 16; x.beginPath(); x.moveTo(0, y); x.lineTo(64, y - 64); x.lineTo(64, y - 48); x.lineTo(0, y + 16); x.closePath(); x.fill(); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 1.4);
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(.11, .11, .95, 48, 1, true), new THREE.MeshStandardMaterial({ map: tex, roughness: .3, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .55 }), 0, 0, 0);
  const glass = add(g, new THREE.CylinderGeometry(.14, .14, .95, 48, 1, true), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: .12, roughness: .02, metalness: 0, clearcoat: 1, envMap: M.chrome.envMap }));
  glass.castShadow = false;
  for (const s of [1, -1]) {
    add(g, new THREE.CylinderGeometry(.16, .16, .07, 48), M.brass, 0, s * .51, 0);
    add(g, new THREE.SphereGeometry(.15, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), M.brass, 0, s * .545, 0).rotation.x = s > 0 ? 0 : Math.PI;
  }
  add(g, new THREE.SphereGeometry(.04, 16, 12), M.brass, 0, .72, 0);
  add(g, new RB(.05, .05, .24, 2, .01), M.brass, 0, .35, -.16); add(g, new RB(.05, .05, .24, 2, .01), M.brass, 0, -.35, -.16);
  const glow = new THREE.PointLight(0xffe0d0, 2.2, 2.5, 2); g.add(glow);
  return { g, tex };
}


function marbleTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
  const g = x.createRadialGradient(256, 256, 40, 256, 256, 256); g.addColorStop(0, '#2a241f'); g.addColorStop(1, '#14110f');
  x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 28; i++) {             // soft marble veins
    x.strokeStyle = `rgba(214,161,95,${.04 + r() * .08})`; x.lineWidth = .6 + r() * 1.6; x.beginPath();
    let px = r() * 512, py = r() * 512; x.moveTo(px, py);
    for (let k = 0; k < 6; k++) { px += (r() - .5) * 180; py += (r() - .3) * 120; x.lineTo(px, py); }
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

function build(canvas) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const env = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), .03).texture;
  const M = materials(env);
  const cam = new THREE.PerspectiveCamera(28, 1, .1, 50);

  scene.add(new THREE.HemisphereLight(0xffe9d2, 0x1a120c, .45));
  const key = new THREE.SpotLight(0xffd7a6, 70, 12, .5, .55, 1.6); key.position.set(1.8, 4.4, 2.8); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0002; key.shadow.radius = 6; key.target.position.set(0, .6, 0); scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0xffb27a, 2.2); rim.position.set(-3, 2.6, -3); scene.add(rim);
  const fill = new THREE.DirectionalLight(0xbfd0ff, .45); fill.position.set(-2.2, 1.5, 3); scene.add(fill);

  // podium: marble disc with a brass edge
  const pod = new THREE.Group(); scene.add(pod);
  add(pod, new THREE.CylinderGeometry(1.55, 1.62, .14, 96), new THREE.MeshPhysicalMaterial({ map: marbleTexture(), roughness: .22, clearcoat: .8, clearcoatRoughness: .15, envMap: env, envMapIntensity: .5 }), 0, .07, 0);
  add(pod, new THREE.TorusGeometry(1.585, .018, 12, 160), M.brass, 0, .14, 0).rotation.x = Math.PI / 2;
  add(pod, new THREE.CylinderGeometry(1.66, 1.7, .05, 96), new THREE.MeshStandardMaterial({ color: 0x0c0a09, roughness: .6 }), 0, .025, 0);

  const chair = makeChair(M); chair.position.y = .14; chair.rotation.y = -.5; scene.add(chair);
  const pole = makePole(M); pole.g.position.set(1.12, 1.25, -.75); scene.add(pole.g);
  add(scene, new THREE.CylinderGeometry(.03, .03, .55, 16), M.brass, 1.12, .52, -.92);

  // round brass mirror behind
  const mirror = new THREE.Group(); mirror.position.set(-.55, 1.62, -1.25); mirror.rotation.y = .25; scene.add(mirror);
  add(mirror, new THREE.TorusGeometry(.62, .045, 24, 120), M.brass);
  add(mirror, new THREE.CircleGeometry(.6, 96), new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 1, roughness: .04, envMap: env, envMapIntensity: 1.1 }), 0, 0, -.01);

  function draw(w, h) {
    if (!w || !h) return;
    r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    const narrow = cam.aspect < 1.05;
    cam.position.set(narrow ? .2 : .35, 1.55, narrow ? 6.4 : 5.6); cam.lookAt(.1, .88, 0);
    r.render(scene, cam);
  }
  return { draw, r };
}

let stage = null, canvas = null, ro = null;
window.BX3D = {
  mount(el) {
    try {
      if (document.body.classList.contains('no3d')) return;
      if (!canvas) {
        canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true');
        // if the graphics card drops the 3D scene, show the still picture of the same scene (images/chair.png)
        canvas.addEventListener('webglcontextlost', () => document.body.classList.add('no3d'));
        stage = build(canvas);
      }
      if (canvas.parentElement !== el) el.appendChild(canvas);
      const paint = () => {
        if (!el.clientWidth || !el.clientHeight) return;   // not laid out yet: the ResizeObserver paints again
        stage.draw(el.clientWidth, el.clientHeight);
        const gl = stage.r.getContext();
        if (gl.isContextLost()) { document.body.classList.add('no3d'); return; }
        const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(4); let seen = 0;
        for (const [fx, fy] of [[.5, .35], [.5, .5], [.42, .45], [.6, .4], [.5, .25]]) { gl.readPixels(Math.floor(w * fx), Math.floor(h * fy), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); seen += px[3]; }
        if (w && h && !seen) document.body.classList.add('no3d');   // drew nothing: fall back to the picture
      };
      if (ro) ro.disconnect();
      ro = new ResizeObserver(paint); ro.observe(el); paint();
      document.body.classList.add('has3d');
    } catch (e) { document.body.classList.add('no3d'); }
  },
};
dispatchEvent(new Event('bx3d-ready'));
