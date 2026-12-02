// Fondo 3D de Mineclonia: isla de bloques que gira, con agua, árboles, nubes y luces neón.
import * as THREE from 'three';

export function fondo(canvas) {
  const low = matchMedia('(pointer:coarse)').matches || innerWidth < 700;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, alpha: false, powerPreference: 'high-performance' }); }
  catch (e) { canvas.style.background = 'radial-gradient(ellipse at 50% 30%,#3a0d6a,#05010f)'; return { setTint() {} }; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, low ? 1.25 : 1.75));
  renderer.shadowMap.enabled = !low;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();
  const fogCol = new THREE.Color('#1a0a3a');
  scene.fog = new THREE.Fog(fogCol, 60, 150);
  const cam = new THREE.PerspectiveCamera(50, 1, 0.5, 400);

  // cielo con degradado
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { top: { value: new THREE.Color('#05010f') }, mid: { value: new THREE.Color('#3a0d6a') }, bot: { value: new THREE.Color('#ff2bd6') }, t: { value: 0 } },
    vertexShader: 'varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform vec3 top, mid, bot; uniform float t; varying vec3 vp;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
      void main(){ float y = vp.y; vec3 c = y > 0.08 ? mix(mid, top, smoothstep(0.08, 0.6, y)) : mix(bot, mid, smoothstep(-0.05, 0.08, y));
        vec2 g = floor(vp.xz / max(vp.y, 0.05) * 60.); float s = step(0.995, h(g)) * smoothstep(0.15, 0.5, y) * (0.6 + 0.4 * sin(t * 2. + h(g) * 40.));
        gl_FragColor = vec4(c + s, 1.); }`,
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), skyMat));

  // sol neón
  const sun = new THREE.Mesh(new THREE.CircleGeometry(18, 48), new THREE.MeshBasicMaterial({ color: '#ffb040', fog: false }));
  sun.position.set(-40, 22, -220); scene.add(sun);
  for (let i = 0; i < 6; i++) { const bar = new THREE.Mesh(new THREE.PlaneGeometry(40, 1.2 + i * 0.35), new THREE.MeshBasicMaterial({ color: '#3a0d6a', fog: false })); bar.position.set(-40, 14 - i * 2.6, -219); scene.add(bar); }

  scene.add(new THREE.HemisphereLight('#9d7dff', '#2a0a3a', 0.9));
  const dir = new THREE.DirectionalLight('#ffd0a0', 2.2);
  dir.position.set(-30, 50, -20); dir.castShadow = !low;
  dir.shadow.mapSize.set(1024, 1024); Object.assign(dir.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 140 });
  scene.add(dir);

  // terreno de bloques
  const R = low ? 20 : 26;
  const noise = (x, z) => Math.sin(x * 0.21) * Math.cos(z * 0.18) * 2.2 + Math.sin((x + z) * 0.09) * 2.5 + Math.cos(x * 0.5 + z * 0.3) * 0.6;
  const blocks = [];
  const C = { grass: '#5cbf3a', grass2: '#4caf34', dirt: '#8a5a32', stone: '#7d7d86', sand: '#e8d590', snow: '#f4f6ff', wood: '#6b4424', leaf: '#2f8f3a', leaf2: '#3aa848', ore: '#00f0ff', ore2: '#ff2bd6', gold: '#ffd200' };
  const heights = new Map();
  for (let x = -R; x <= R; x++) for (let z = -R; z <= R; z++) {
    const d = Math.hypot(x, z) / R; if (d > 1) continue;
    const fall = Math.pow(1 - d, 0.7);
    const hgt = Math.round((noise(x, z) + 6) * fall + (1 - fall) * -2 + (x > 6 && z < -2 ? fall * 7 : 0));
    heights.set(x + ',' + z, hgt);
    const bottom = Math.max(-6, hgt - 4 - Math.round((1 - d) * 6));
    for (let y = bottom; y <= hgt; y++) {
      let c = y === hgt ? (hgt <= 0 ? C.sand : hgt >= 11 ? C.snow : ((x * 7 + z * 13) & 3 ? C.grass : C.grass2)) : y > hgt - 3 ? C.dirt : C.stone;
      if (y < hgt - 2 && ((x * 31 + y * 17 + z * 7) % 23 === 0)) c = [C.ore, C.ore2, C.gold][(x + z + y + 99) % 3];
      if (y === bottom || y === hgt || Math.abs(x) === R || Math.abs(z) === R || d > 0.85 || y > hgt - 2) blocks.push([x, y, z, c]);
    }
  }
  // árboles
  const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(7);
  for (let i = 0; i < (low ? 14 : 24); i++) {
    const a = rnd() * Math.PI * 2, rr = rnd() * R * 0.75, x = Math.round(Math.cos(a) * rr), z = Math.round(Math.sin(a) * rr);
    const g = heights.get(x + ',' + z); if (g == null || g <= 0 || g >= 10) continue;
    const th = 3 + (rnd() * 2 | 0);
    for (let y = 1; y <= th; y++) blocks.push([x, g + y, z, C.wood]);
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let dy = th - 1; dy <= th + 1; dy++) {
      if (Math.abs(dx) + Math.abs(dz) + Math.max(0, dy - th) * 2 > 3 || (dx === 0 && dz === 0 && dy < th + 1)) continue;
      blocks.push([x + dx, g + dy, z + dz, (dx + dz) & 1 ? C.leaf : C.leaf2]);
    }
  }
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0 });
  const inst = new THREE.InstancedMesh(geo, mat, blocks.length);
  inst.castShadow = inst.receiveShadow = !low;
  const m4 = new THREE.Matrix4(), col = new THREE.Color();
  const glow = [];
  blocks.forEach(([x, y, z, c], i) => {
    m4.makeTranslation(x, y, z); inst.setMatrixAt(i, m4);
    col.set(c); if (c === C.ore || c === C.ore2 || c === C.gold) { col.multiplyScalar(1.6); glow.push([x, y, z, c]); }
    col.offsetHSL(0, 0, (((x * 13 + y * 7 + z * 3) % 5) - 2) * 0.012);
    inst.setColorAt(i, col);
  });
  const island = new THREE.Group(); island.add(inst); scene.add(island);

  // bloques de luz neón flotando
  const lamps = [];
  for (let i = 0; i < 5; i++) {
    const c = ['#00f0ff', '#ff2bd6', '#39ff88', '#ffd200', '#9d4dff'][i];
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), new THREE.MeshBasicMaterial({ color: c }));
    const a = i / 5 * Math.PI * 2; m.userData = { a, r: R * 0.55, y: 14 + i * 1.3, c };
    const l = new THREE.PointLight(c, low ? 0 : 25, 22, 2); m.add(l);
    island.add(m); lamps.push(m);
  }

  // agua
  const water = new THREE.Mesh(new THREE.CircleGeometry(R * 4, 64), new THREE.MeshStandardMaterial({ color: '#1a4aff', transparent: true, opacity: 0.72, roughness: 0.15, metalness: 0.3, emissive: '#0a1a6a', emissiveIntensity: 0.5 }));
  water.rotation.x = -Math.PI / 2; water.position.y = 0.45; water.receiveShadow = !low; scene.add(water);

  // nubes de bloques
  const clouds = new THREE.Group();
  const cm = new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, emissive: '#6a4aaa', emissiveIntensity: 0.25 });
  for (let i = 0; i < 9; i++) {
    const g = new THREE.Group();
    for (let k = 0; k < 4 + (rnd() * 4 | 0); k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(4 + rnd() * 5, 1.4, 3 + rnd() * 4), cm); b.position.set(rnd() * 6 - 3, 0, rnd() * 5 - 2.5); g.add(b); }
    g.position.set(rnd() * 160 - 80, 24 + rnd() * 8, rnd() * 160 - 80); clouds.add(g);
  }
  scene.add(clouds);

  // partículas brillantes
  const pN = low ? 120 : 260, pg = new THREE.BufferGeometry(), pp = new Float32Array(pN * 3);
  for (let i = 0; i < pN; i++) { pp[i * 3] = rnd() * 80 - 40; pp[i * 3 + 1] = rnd() * 30; pp[i * 3 + 2] = rnd() * 80 - 40; }
  pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const pts = new THREE.Points(pg, new THREE.PointsMaterial({ color: '#ffffff', size: 0.25, transparent: true, opacity: 0.8 }));
  scene.add(pts);

  const tint = { target: new THREE.Color('#ff2bd6'), cur: new THREE.Color('#ff2bd6') };
  function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  addEventListener('resize', resize); resize();
  let mx = 0, my = 0; addEventListener('pointermove', e => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; });

  let last = performance.now(), visible = true;
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; last = performance.now(); });
  function loop(now) {
    requestAnimationFrame(loop);
    if (!visible) return;
    const t = now / 1000; last = now;
    const a = t * 0.06;
    const dist = innerWidth < innerHeight ? 78 : 58;
    cam.position.set(Math.cos(a) * dist + mx * 6, 26 - my * 6, Math.sin(a) * dist);
    cam.lookAt(0, 4, 0);
    skyMat.uniforms.t.value = t;
    tint.cur.lerp(tint.target, 0.03); skyMat.uniforms.bot.value.copy(tint.cur);
    lamps.forEach((m, i) => { const u = m.userData; m.position.set(Math.cos(u.a + t * 0.3) * u.r, u.y + Math.sin(t * 1.5 + i) * 0.8, Math.sin(u.a + t * 0.3) * u.r); m.rotation.set(t, t * 1.3, 0); });
    clouds.children.forEach((g, i) => { g.position.x += 0.02 + i * 0.002; if (g.position.x > 90) g.position.x = -90; });
    const pa = pg.attributes.position.array; for (let i = 0; i < pN; i++) { pa[i * 3 + 1] += 0.01 + (i % 5) * 0.003; if (pa[i * 3 + 1] > 30) pa[i * 3 + 1] = 0; } pg.attributes.position.needsUpdate = true;
    water.material.emissiveIntensity = 0.45 + Math.sin(t * 0.8) * 0.1;
    renderer.render(scene, cam);
  }
  requestAnimationFrame(loop);
  return { setTint(c) { tint.target.set(c); } };
}
