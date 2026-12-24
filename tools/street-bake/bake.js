/* Précalcul de la rue derrière la fenêtre (voir README.md).
   À charger dans la console de la page de dev ouverte avec ?street3d :
     const b = await import('/tools/street-bake/bake.js')
     await b.bake({ mode: 'depth' })   // carte de profondeur (une image)
     await b.bake({ mode: 'color' })   // vidéo : 210 images, envoyées au serveur recv.py
   L'onglet doit rester au premier plan (sinon le navigateur ralentit tout). */
import bakeCfg from '/src/components/crime/street/bake.json'

export async function bake({ mode = 'color', N = 210, FPS = 25, server = 'http://127.0.0.1:8765' } = {}) {
  const { gl, scene, clock } = window.__three
  const THREE = await import('/node_modules/.vite/deps/three.js')
  const depth = mode === 'depth'
  // image fixe pour la vue de loin : sans faisceaux ni halos (ils n'ont pas de profondeur)
  const still = mode === 'still'
  const W = depth ? 1200 : 2400
  const H = depth ? 776 : 1552
  const FACE = depth ? 1024 : 1536
  if (depth || still) N = 1

  // racine de la rue : le groupe qui contient la chaussée (x = -10,5)
  let glass = null
  scene.traverse((o) => { if (o.name === 'lamp-glass') glass = o })
  if (!glass) throw new Error('rue 3D absente : ouvrir la page avec ?street3d')
  let a = glass
  while (a.parent && !a.parent.children.some((c) => Math.abs(c.position.x + 10.5) < 0.01 && c.type === 'Group')) a = a.parent
  const root = a.parent
  const inRoot = new Set()
  root.traverse((o) => inRoot.add(o))
  const rain = root.children.filter((c) => c.isMesh)
  // hors rue, pluie, et (profondeur) tout ce qui n'est pas une surface : calque 5, ignoré
  const moved = []
  scene.traverse((o) => {
    if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return
    const m = Array.isArray(o.material) ? o.material[0] : o.material
    const skip = !inRoot.has(o) || rain.includes(o) || ((depth || still) && (o.isSprite || o.isPoints || o.isLine || m?.blending === THREE.AdditiveBlending || m?.colorWrite === false))
    if (skip) { moved.push([o, o.layers.mask]); o.layers.set(5) }
  })

  // projecteurs de la pièce (lampe du dossier de l'intro, torche) : ils portent jusque
  // dans la rue à travers le mur, on les éteint le temps de chaque rendu
  const roomSpots = []
  scene.traverse((o) => { if (o.isSpotLight && !inRoot.has(o)) roomSpots.push(o) })

  // temps virtuel : chaque image avance exactement de 1/FPS
  const realNow = performance.now.bind(performance)
  let vt = realNow()
  const base = vt
  performance.now = () => vt
  window.__trip.phase = 'window'
  window.__trip.t = 10
  const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))

  const cubeRT = new THREE.WebGLCubeRenderTarget(FACE, { type: THREE.HalfFloatType })
  const cube = new THREE.CubeCamera(0.05, 90, cubeRT)
  cube.position.fromArray(bakeCfg.eye)
  for (const c of cube.children) { c.layers.disableAll(); c.layers.enable(0); c.layers.enable(3) }
  scene.add(cube)
  const distMat = new THREE.ShaderMaterial({
    uniforms: { uEye: { value: new THREE.Vector3().fromArray(bakeCfg.eye) } },
    vertexShader: `varying vec3 vW; void main(){ vec4 p = vec4(position,1.0);
      #ifdef USE_INSTANCING
      p = instanceMatrix * p;
      #endif
      p = modelMatrix * p; vW = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: 'uniform vec3 uEye; varying vec3 vW; void main(){ gl_FragColor = vec4(vec3(distance(vW, uEye)), 1.0); }',
    side: THREE.DoubleSide,
  })

  const outRT = new THREE.WebGLRenderTarget(W, H)
  const qs = new THREE.Scene()
  const qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  // même projection que l'affichage (PrerenderedStreet) : lacet / tangage -> direction
  const dir = 'float yaw=mix(uRange.x,uRange.y,vUv.x); float pitch=mix(uRange.z,uRange.w,vUv.y); vec3 d=vec3(-cos(yaw)*cos(pitch), sin(pitch), -sin(yaw)*cos(pitch));'
  const encode = depth
    ? `float v = clamp(textureCube(uCube,d).r / ${bakeCfg.depthMax.toFixed(1)}, 0.0, 1.0) * 65535.0; float hi = floor(v / 256.0); gl_FragColor = vec4(hi / 255.0, (v - hi * 256.0) / 255.0, 0.0, 1.0);`
    : 'vec3 c = max(textureCube(uCube,d).rgb, 0.0); c = c / (1.0 + c); gl_FragColor = vec4(pow(c, vec3(1.0/2.2)), 1.0);'
  const mat = new THREE.ShaderMaterial({
    uniforms: { uCube: { value: cubeRT.texture }, uRange: { value: new THREE.Vector4(bakeCfg.yaw[0], bakeCfg.yaw[1], bakeCfg.pitch[0], bakeCfg.pitch[1]) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `uniform samplerCube uCube; uniform vec4 uRange; varying vec2 vUv; void main(){ ${dir} ${encode} }`,
    depthTest: false,
    depthWrite: false,
  })
  qs.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat))
  const buf = new Uint8Array(W * H * 4)
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const ctx = cv.getContext('2d')
  const img = ctx.createImageData(W, H)
  let t0 = null
  try {
    // l'ambiance de la pièce s'éteint et le brouillard s'installe peu à peu quand on
    // regarde dehors : on laisse passer ce fondu avant la première image
    const WARM = 200
    for (let i = 0; i < WARM; i++) {
      vt = base + (i * 1000) / FPS
      await new Promise((r) => requestAnimationFrame(r))
    }
    for (let i = 0; i < N; i++) {
      vt = base + ((WARM + i) * 1000) / FPS
      await frame()
      await frame()
      if (i === 0) t0 = clock.elapsedTime
      scene.traverse((o) => { if (o.isLight && o.castShadow && o.shadow) o.shadow.needsUpdate = true })
      gl.shadowMap.needsUpdate = true
      // le tri des petits objets de la pièce (SmallCull) remet les calques à chaque image
      for (const [o] of moved) o.layers.set(5)
      const prevTM = gl.toneMapping
      const prevClear = gl.getClearAlpha()
      gl.toneMapping = THREE.NoToneMapping
      if (depth) { scene.overrideMaterial = distMat; gl.setClearColor(0x000000, 1) }
      const fog = scene.fog
      if (depth) scene.fog = null
      const lit = roomSpots.map((l) => l.intensity)
      for (const l of roomSpots) l.intensity = 0
      cube.update(gl, scene)
      roomSpots.forEach((l, k) => { l.intensity = lit[k] })
      scene.overrideMaterial = null
      scene.fog = fog
      gl.setRenderTarget(outRT)
      gl.render(qs, qc)
      gl.setRenderTarget(null)
      gl.toneMapping = prevTM
      gl.setClearAlpha(prevClear)
      gl.readRenderTargetPixels(outRT, 0, 0, W, H, buf)
      for (let y = 0; y < H; y++) img.data.set(buf.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4)
      ctx.putImageData(img, 0, 0)
      const blob = await new Promise((r) => cv.toBlob(r, depth ? 'image/png' : 'image/jpeg', 0.95))
      await fetch(`${server}/${depth ? 'depth' : still ? 'still' : 'frame/' + i}`, { method: 'POST', body: blob })
      window.__bakeProgress = i + 1
    }
    // horloge des feux au début de la vidéo (bake.json : t0)
    if (!depth && !still) await fetch(`${server}/meta`, { method: 'POST', body: JSON.stringify({ t0 }) })
  } finally {
    performance.now = realNow
    for (const [o, m] of moved) o.layers.mask = m
    scene.remove(cube)
    cubeRT.dispose()
    outRT.dispose()
    mat.dispose()
    distMat.dispose()
    window.__trip.phase = 'off'
  }
  return { t0 }
}
