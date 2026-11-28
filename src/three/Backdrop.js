/* ═══════════════════════════════════════════════════════════════════════
   Backdrop — one persistent three.js world.
   Each slide owns a scene; scenes crossfade by scaling in/out.
   ═══════════════════════════════════════════════════════════════════════ */

import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { gsap } from 'gsap'

const CYAN = 0x5ef2ff
const BLUE = 0x4d6bfe
const VIOLET = 0xb57bff
const ICE = 0x9fc0ff

/* ─────────────────────────── helpers ────────────────────────────────── */

function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

let _glowTex = null
function glowTexture() {
  if (_glowTex) return _glowTex
  const s = 128
  const c = document.createElement('canvas')
  c.width = c.height = s
  const ctx = c.getContext('2d')
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.16, 'rgba(255,255,255,0.9)')
  g.addColorStop(0.42, 'rgba(255,255,255,0.22)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, s, s)
  _glowTex = new THREE.CanvasTexture(c)
  _glowTex.colorSpace = THREE.SRGBColorSpace
  return _glowTex
}

function pointsMaterial(color, size, opacity = 0.9) {
  return new THREE.PointsMaterial({
    color,
    size,
    map: glowTexture(),
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  })
}

function makePoints(count, radiusMin, radiusMax, color, size, rng, flatten = 0.7) {
  const pos = new Float32Array(count * 3)
  const col = new Float32Array(count * 3)
  const c = new THREE.Color()
  for (let i = 0; i < count; i++) {
    const r = radiusMin + Math.pow(rng(), 0.7) * (radiusMax - radiusMin)
    const theta = rng() * Math.PI * 2
    const phi = Math.acos(2 * rng() - 1)
    pos[i * 3] = r * Math.sin(phi) * Math.cos(theta)
    pos[i * 3 + 1] = r * Math.cos(phi) * flatten
    pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta)
    c.setHSL(0.56 + rng() * 0.12, 0.9, 0.55 + rng() * 0.3)
    col[i * 3] = c.r
    col[i * 3 + 1] = c.g
    col[i * 3 + 2] = c.b
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  const mat = pointsMaterial(color, size, 0.75)
  mat.vertexColors = true
  return new THREE.Points(geo, mat)
}

function lineMaterial(color, opacity = 0.4) {
  return new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
}

function ringLine(radius, color, opacity, segments = 256) {
  const pts = []
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2
    pts.push(new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, 0))
  }
  const geo = new THREE.BufferGeometry().setFromPoints(pts)
  return new THREE.Line(geo, lineMaterial(color, opacity))
}

/* ─────────────────────────── scenes ─────────────────────────────────── */

const CORE_VERT = /* glsl */ `
  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vView;
  varying float vDisp;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i), hash(i + vec3(1.0, 0.0, 0.0)), f.x),
          mix(hash(i + vec3(0.0, 1.0, 0.0)), hash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
      mix(mix(hash(i + vec3(0.0, 0.0, 1.0)), hash(i + vec3(1.0, 0.0, 1.0)), f.x),
          mix(hash(i + vec3(0.0, 1.0, 1.0)), hash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
      f.z
    );
  }

  void main() {
    vec3 p = position;
    vec3 n = normalize(position);
    float a = noise(n * 2.1 + vec3(0.0, uTime * 0.16, 0.0));
    float b = noise(n * 5.4 - vec3(uTime * 0.1, 0.0, 0.0));
    float disp = (a - 0.5) * 0.52 + (b - 0.5) * 0.16;
    p += normal * disp;
    vDisp = disp;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`

const CORE_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColA;
  uniform vec3 uColB;
  uniform vec3 uColC;
  varying vec3 vNormal;
  varying vec3 vView;
  varying float vDisp;

  void main() {
    float fres = pow(1.0 - clamp(dot(vNormal, vView), 0.0, 1.0), 3.0);
    float band = sin(vDisp * 26.0 + uTime * 1.1) * 0.5 + 0.5;
    vec3 col = mix(vec3(0.01, 0.022, 0.1), uColB, smoothstep(-0.02, 0.2, vDisp) * 0.65);
    col = mix(col, uColC, band * 0.18);
    col = mix(col, vec3(0.12, 0.72, 1.0), fres * 0.8);
    float alpha = 0.22 + fres * 0.55;
    gl_FragColor = vec4(col * (0.45 + fres * 0.85), alpha);
  }
`

function coreScene() {
  const rng = mulberry32(7)
  const group = new THREE.Group()
  const shader = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColA: { value: new THREE.Color(BLUE) },
      uColB: { value: new THREE.Color(CYAN) },
      uColC: { value: new THREE.Color(VIOLET) },
    },
    vertexShader: CORE_VERT,
    fragmentShader: CORE_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  })

  const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(2.05, 5), shader)
  group.add(blob)

  const inner = new THREE.Mesh(
    new THREE.SphereGeometry(1.32, 48, 48),
    new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec3 vN; varying vec3 vV;
        void main(){
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vN = normalize(normalMatrix * normal);
          vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; varying vec3 vN; varying vec3 vV;
        void main(){
          float f = pow(1.0 - clamp(dot(vN, vV), 0.0, 1.0), 2.0);
          vec3 c = mix(vec3(0.002, 0.008, 0.035), vec3(0.04, 0.34, 0.75), f);
          gl_FragColor = vec4(c, 0.72);
        }`,
      transparent: true,
      depthWrite: false,
    })
  )
  group.add(inner)

  const hot = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture(),
      color: 0x8ff4ff,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  )
  hot.scale.setScalar(0.95)
  group.add(hot)

  const cage = new THREE.LineSegments(
    new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(2.55, 1)),
    lineMaterial(0x3d63ff, 0.18)
  )
  group.add(cage)

  const rings = []
  const ringDefs = [
    [3.0, 0.5, 0.32, CYAN],
    [2.75, 1.2, -0.4, VIOLET],
    [3.25, -0.7, 0.9, BLUE],
  ]
  ringDefs.forEach(([r, rx, ry, color], i) => {
    const ring = ringLine(r, color, 0.34)
    ring.rotation.x = rx
    ring.rotation.y = ry
    group.add(ring)
    rings.push(ring)

    const bead = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture(),
        color,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    )
    bead.scale.setScalar(0.42)
    bead.position.set(Math.cos(i * 2) * r, Math.sin(i * 2) * r, 0)
    ring.add(bead)
    rings.push(bead)
  })

  const shell = makePoints(1300, 3.2, 5.6, 0x9fc0ff, 0.055, rng)
  group.add(shell)

  let t = 0
  return {
    group,
    animate(dt, elapsed) {
      t = elapsed
      shader.uniforms.uTime.value = t
      inner.material.uniforms.uTime.value = t
      blob.rotation.y += dt * 0.09
      blob.rotation.x = Math.sin(t * 0.21) * 0.12
      cage.rotation.y -= dt * 0.045
      cage.rotation.z = Math.cos(t * 0.16) * 0.08
      inner.rotation.y -= dt * 0.05
      rings.forEach((r, i) => {
        if (r.isSprite) return
        r.rotation.z += dt * (i === 1 ? -0.09 : 0.06) * (i + 1) * 0.4
      })
      shell.rotation.y += dt * 0.014
      group.position.y = Math.sin(t * 0.5) * 0.055
    },
  }
}

function donutScene() {
  const rng = mulberry32(11)
  const group = new THREE.Group()
  group.rotation.set(-0.32, -0.28, 0.12)

  const track = new THREE.Mesh(
    new THREE.TorusGeometry(2.35, 0.012, 6, 260),
    new THREE.MeshBasicMaterial({ color: 0x31427a, transparent: true, opacity: 0.55 })
  )
  group.add(track)

  const arcMat = new THREE.MeshBasicMaterial({
    color: CYAN,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const arc = new THREE.Mesh(
    new THREE.TorusGeometry(2.35, 0.032, 8, 240, Math.PI * 2 * 0.6394),
    arcMat
  )
  arc.rotation.z = Math.PI / 2
  group.add(arc)

  const glowArc = new THREE.Mesh(
    new THREE.TorusGeometry(2.35, 0.12, 8, 240, Math.PI * 2 * 0.6394),
    new THREE.MeshBasicMaterial({
      color: 0x2b8bff,
      transparent: true,
      opacity: 0.12,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  )
  glowArc.rotation.z = Math.PI / 2
  group.add(glowArc)

  const cap = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture(),
      color: CYAN,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  )
  cap.scale.setScalar(0.9)
  const end = Math.PI / 2 - Math.PI * 2 * 0.6394
  cap.position.set(Math.cos(end) * 2.35, Math.sin(end) * 2.35, 0)
  group.add(cap)

  // gauge ticks
  const tickGeo = new THREE.BoxGeometry(0.012, 0.15, 0.012)
  const ticks = new THREE.InstancedMesh(
    tickGeo,
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      vertexColors: false,
    }),
    72
  )
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const c = new THREE.Color()
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2
    const r = 2.62
    m.makeRotationZ(a)
    m.setPosition(Math.cos(a) * r, Math.sin(a) * r, 0)
    ticks.setMatrixAt(i, m)
    const on = i / 72 <= 0.6394
    c.set(on ? 0x7ef6ff : 0x22304f)
    ticks.setColorAt(i, c)
  }
  group.add(ticks)

  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture(),
      color: 0x2c58d8,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  )
  halo.scale.setScalar(5.2)
  halo.position.z = -0.6
  group.add(halo)

  const dust = makePoints(500, 3.2, 5.8, 0x9fc0ff, 0.045, rng)
  group.add(dust)

  let t = 0
  return {
    group,
    animate(dt) {
      t += dt
      group.rotation.z = 0.12 + Math.sin(t * 0.25) * 0.04
      group.rotation.y = -0.28 + Math.sin(t * 0.35) * 0.08
      dust.rotation.y -= dt * 0.015
      cap.scale.setScalar(0.86 + Math.sin(t * 2.4) * 0.08)
      arcMat.opacity = 0.8 + Math.sin(t * 1.6) * 0.12
    },
  }
}

function latticeScene() {
  const rng = mulberry32(23)
  const group = new THREE.Group()
  group.rotation.set(0.34, -0.55, 0)

  const NX = 9
  const NY = 5
  const NZ = 7
  const count = NX * NY * NZ
  const geo = new THREE.OctahedronGeometry(0.052, 0)
  const mat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    vertexColors: false,
  })
  const mesh = new THREE.InstancedMesh(geo, mat, count)
  const colors = new Float32Array(count * 3)
  const bases = []
  const dummy = new THREE.Object3D()
  const c = new THREE.Color()
  let i = 0
  for (let x = 0; x < NX; x++) {
    for (let y = 0; y < NY; y++) {
      for (let z = 0; z < NZ; z++) {
        const px = (x - (NX - 1) / 2) * 0.5
        const py = (y - (NY - 1) / 2) * 0.5
        const pz = (z - (NZ - 1) / 2) * 0.5
        bases.push([px, py, pz, rng()])
        c.setHSL(0.58 + (x / NX) * 0.13, 0.95, 0.5 + rng() * 0.18)
        colors[i * 3] = c.r
        colors[i * 3 + 1] = c.g
        colors[i * 3 + 2] = c.b
        i++
      }
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  mat.vertexColors = true
  group.add(mesh)

  const frame = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(4.7, 2.6, 3.4)),
    lineMaterial(0x4d6bfe, 0.16)
  )
  group.add(frame)

  const planeGeo = new THREE.BufferGeometry()
  const verts = []
  for (let k = 0; k < 6; k++) {
    const z = -1.7 + k * 0.68
    verts.push(-2.35, -1.3, z, 2.35, -1.3, z)
  }
  planeGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3))
  group.add(new THREE.LineSegments(planeGeo, lineMaterial(0x3a5bb5, 0.1)))

  const dust = makePoints(360, 3.4, 6.2, 0x6f9bff, 0.05, rng)
  group.add(dust)

  let t = 0
  return {
    group,
    animate(dt) {
      t += dt
      for (let n = 0; n < count; n++) {
        const [bx, by, bz, seed] = bases[n]
        const wave = Math.sin(t * 0.9 + bx * 1.6 + bz * 1.1 + seed * 3) * 0.09
        dummy.position.set(bx, by + wave, bz)
        dummy.rotation.set(t * 0.2 + seed, t * 0.15, 0)
        const s = 0.75 + (Math.sin(t * 1.4 + seed * 8) * 0.5 + 0.5) * 0.6
        dummy.scale.setScalar(s)
        dummy.updateMatrix()
        mesh.setMatrixAt(n, dummy.matrix)
      }
      mesh.instanceMatrix.needsUpdate = true
      mesh.rotation.y += dt * 0.04
      group.rotation.y = -0.55 + Math.sin(t * 0.2) * 0.08
      dust.rotation.y += dt * 0.01
    },
  }
}

function warpScene() {
  const rng = mulberry32(31)
  const group = new THREE.Group()
  const COUNT = 900
  const pos = new Float32Array(COUNT * 6)
  const col = new Float32Array(COUNT * 6)
  const data = []
  const c = new THREE.Color()
  for (let i = 0; i < COUNT; i++) {
    const a = rng() * Math.PI * 2
    const r = 0.5 + Math.pow(rng(), 0.55) * 6.2
    const z = -46 + rng() * 56
    const len = 0.35 + rng() * 2.6
    data.push({ a, r, z, len, speed: 7 + rng() * 15 })
    pos[i * 6] = Math.cos(a) * r
    pos[i * 6 + 1] = Math.sin(a) * r * 0.72
    pos[i * 6 + 2] = z
    pos[i * 6 + 3] = Math.cos(a) * r
    pos[i * 6 + 4] = Math.sin(a) * r * 0.72
    pos[i * 6 + 5] = z - len
    c.setHSL(0.55 + rng() * 0.14, 0.9, 0.55 + rng() * 0.35)
    for (let k = 0; k < 3; k++) {
      col[i * 6 + k * 3] = c.r
      col[i * 6 + k * 3 + 1] = c.g
      col[i * 6 + k * 3 + 2] = c.b
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  const mat = new THREE.LineBasicMaterial({
    transparent: true,
    opacity: 0.72,
    vertexColors: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const lines = new THREE.LineSegments(geo, mat)
  group.add(lines)

  const gate = ringLine(2.1, CYAN, 0.32, 128)
  gate.position.z = -22
  group.add(gate)
  const gate2 = ringLine(3.4, VIOLET, 0.2, 128)
  gate2.position.z = -34
  group.add(gate2)

  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture(),
      color: 0x2e6bff,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  )
  glow.scale.setScalar(11)
  glow.position.z = -26
  group.add(glow)

  let t = 0
  return {
    group,
    animate(dt) {
      t += dt
      const arr = geo.attributes.position.array
      for (let i = 0; i < COUNT; i++) {
        const d = data[i]
        d.z += d.speed * dt * (1 + t * 0.02)
        if (d.z > 9) {
          d.z = -46
          d.r = 0.5 + Math.pow(rng(), 0.55) * 6.2
          d.a = rng() * Math.PI * 2
        }
        const x = Math.cos(d.a) * d.r
        const y = Math.sin(d.a) * d.r * 0.72
        arr[i * 6] = x
        arr[i * 6 + 1] = y
        arr[i * 6 + 2] = d.z
        arr[i * 6 + 3] = x
        arr[i * 6 + 4] = y
        arr[i * 6 + 5] = d.z - d.len * 2.4
      }
      geo.attributes.position.needsUpdate = true
      group.rotation.z = Math.sin(t * 0.2) * 0.06
      gate.rotation.z += dt * 0.3
      gate2.rotation.z -= dt * 0.2
      glow.material.opacity = 0.2 + Math.sin(t * 0.8) * 0.06
    },
  }
}

function barsScene() {
  const rng = mulberry32(41)
  const group = new THREE.Group()
  group.rotation.set(0.2, -0.62, 0)
  const HEIGHTS = [0.9, 1.4, 1.9, 2.4, 2.7, 2.2, 1.6]
  const bars = []
  const barGeo = new THREE.BoxGeometry(0.34, 1, 0.34)
  barGeo.translate(0, 0.5, 0)

  const shaderVert = /* glsl */ `
    varying float vY;
    varying vec3 vN; varying vec3 vV;
    void main() {
      vY = position.y;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vN = normalize(normalMatrix * normal);
      vV = normalize(-mv.xyz);
      gl_Position = projectionMatrix * mv;
    }
  `
  const shaderFrag = /* glsl */ `
    varying float vY; varying vec3 vN; varying vec3 vV;
    void main() {
      float f = pow(1.0 - clamp(dot(vN, vV), 0.0, 1.0), 1.8);
      vec3 col = mix(vec3(0.008, 0.028, 0.22), vec3(0.05, 0.4, 0.9), clamp(vY * 0.46 + 0.16, 0.0, 1.0));
      col = mix(col, vec3(0.42, 0.22, 0.85), f * 0.45);
      gl_FragColor = vec4(col * (0.8 + f * 0.5), 0.62);
    }
  `
  HEIGHTS.forEach((h, i) => {
    const mat = new THREE.ShaderMaterial({
      vertexShader: shaderVert,
      fragmentShader: shaderFrag,
      transparent: true,
      depthWrite: true,
      side: THREE.FrontSide,
    })
    const bar = new THREE.Mesh(barGeo, mat)
    const x = (i - (HEIGHTS.length - 1) / 2) * 0.56
    bar.position.set(x, -1.55, 0)
    bar.scale.y = 0.001
    bar.userData = { h, x, base: 0.35 + i * 0.08 }
    group.add(bar)
    bars.push(bar)

    const edge = new THREE.LineSegments(
      new THREE.EdgesGeometry(barGeo),
      lineMaterial(i === 4 ? 0x9ff8ff : 0x5b8cff, 0.5)
    )
    edge.position.copy(bar.position)
    edge.scale.y = 0.001
    bar.userData.edge = edge
    group.add(edge)
  })

  const base = new THREE.GridHelper(9, 18, 0x4070d0, 0x203560)
  base.position.y = -1.56
  base.material.transparent = true
  base.material.opacity = 0.42
  base.material.depthWrite = false
  group.add(base)

  const dust = makePoints(260, 3, 6, 0x6f9bff, 0.045, rng)
  group.add(dust)

  let grow = 0
  let t = 0
  return {
    group,
    enter() {
      grow = 0
      bars.forEach((b, i) => {
        b.scale.y = 0.001
        b.userData.edge.scale.y = 0.001
        gsap.to(b.scale, { y: b.userData.h, duration: 1.2, delay: 0.12 + i * 0.07, ease: 'expo.out' })
        gsap.to(b.userData.edge.scale, { y: b.userData.h, duration: 1.2, delay: 0.12 + i * 0.07, ease: 'expo.out' })
      })
    },
    animate(dt) {
      t += dt
      group.rotation.y = -0.62 + Math.sin(t * 0.22) * 0.07
      dust.rotation.y += dt * 0.01
      bars.forEach((b, i) => {
        b.scale.x = 1 + Math.sin(t * 1.1 + i) * 0.03
        b.userData.edge.scale.x = b.scale.x
      })
      base.material.opacity = 0.26 + Math.sin(t * 0.8) * 0.06
    },
  }
}

function graphScene() {
  const rng = mulberry32(53)
  const group = new THREE.Group()
  const nodes = []
  const N = 44
  for (let i = 0; i < N; i++) {
    const r = 0.7 + Math.pow(rng(), 0.6) * 2.5
    const theta = rng() * Math.PI * 2
    const phi = Math.acos(2 * rng() - 1)
    nodes.push(
      new THREE.Vector3(
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.cos(phi) * 0.85,
        r * Math.sin(phi) * Math.sin(theta) * 0.7
      )
    )
  }
  // pull a few nodes toward the centre for structure
  nodes[0].set(0, 0, 0)
  nodes[1].set(1.4, 0.8, 0.2)

  const positions = new Float32Array(N * 3)
  const colors = new Float32Array(N * 3)
  const c = new THREE.Color()
  nodes.forEach((v, i) => {
    positions[i * 3] = v.x
    positions[i * 3 + 1] = v.y
    positions[i * 3 + 2] = v.z
    c.setHSL(0.55 + rng() * 0.13, 0.92, 0.62 + rng() * 0.25)
    colors[i * 3] = c.r
    colors[i * 3 + 1] = c.g
    colors[i * 3 + 2] = c.b
  })
  const pGeo = new THREE.BufferGeometry()
  pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  pGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  const pMat = pointsMaterial(0xffffff, 0.26, 1)
  pMat.vertexColors = true
  const pts = new THREE.Points(pGeo, pMat)
  group.add(pts)

  const edges = []
  const used = new Set()
  for (let i = 0; i < N; i++) {
    const sorted = nodes
      .map((v, j) => ({ j, d: v.distanceTo(nodes[i]) }))
      .filter((o) => o.j !== i)
      .sort((a, b) => a.d - b.d)
    for (let k = 0; k < 3; k++) {
      const j = sorted[k].j
      const key = i < j ? `${i}-${j}` : `${j}-${i}`
      if (!used.has(key)) {
        used.add(key)
        edges.push([i, j])
      }
    }
  }
  const ePos = new Float32Array(edges.length * 6)
  const eCol = new Float32Array(edges.length * 6)
  edges.forEach(([a, b], i) => {
    ePos[i * 6] = nodes[a].x
    ePos[i * 6 + 1] = nodes[a].y
    ePos[i * 6 + 2] = nodes[a].z
    ePos[i * 6 + 3] = nodes[b].x
    ePos[i * 6 + 4] = nodes[b].y
    ePos[i * 6 + 5] = nodes[b].z
    for (let k = 0; k < 3; k++) {
      eCol[i * 6 + k * 3] = 0.28
      eCol[i * 6 + k * 3 + 1] = 0.5
      eCol[i * 6 + k * 3 + 2] = 1
    }
  })
  const eGeo = new THREE.BufferGeometry()
  eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3))
  eGeo.setAttribute('color', new THREE.BufferAttribute(eCol, 3))
  const eMat = new THREE.LineBasicMaterial({
    transparent: true,
    opacity: 0.3,
    vertexColors: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  group.add(new THREE.LineSegments(eGeo, eMat))

  const pulses = []
  for (let i = 0; i < 10; i++) {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture(),
        color: i % 3 === 0 ? VIOLET : CYAN,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    )
    s.scale.setScalar(0.2)
    group.add(s)
    pulses.push({ sprite: s, edge: Math.floor(rng() * edges.length), t: rng(), speed: 0.08 + rng() * 0.22 })
  }

  const coreGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture(),
      color: 0x6fd8ff,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  )
  coreGlow.scale.setScalar(1.2)
  group.add(coreGlow)

  const dust = makePoints(300, 3.4, 6, 0x7da6ff, 0.045, rng)
  group.add(dust)

  let t = 0
  return {
    group,
    animate(dt) {
      t += dt
      group.rotation.y += dt * 0.055
      group.rotation.x = Math.sin(t * 0.18) * 0.06
      dust.rotation.y -= dt * 0.008
      pulses.forEach((p) => {
        p.t += dt * p.speed
        if (p.t > 1) {
          p.t = 0
          p.edge = Math.floor(rng() * edges.length)
        }
        const [a, b] = edges[p.edge]
        p.sprite.position.lerpVectors(nodes[a], nodes[b], p.t)
        const pulse = 0.7 + Math.sin(p.t * Math.PI) * 0.5
        p.sprite.scale.setScalar(0.2 * pulse)
      })
      pts.material.opacity = 0.85 + Math.sin(t * 2) * 0.1
    },
  }
}

function stackScene() {
  const rng = mulberry32(67)
  const group = new THREE.Group()
  group.rotation.set(0.28, -0.5, 0.08)
  const slabs = []
  for (let i = 0; i < 5; i++) {
    const w = 2.8 - i * 0.12
    const d = 1.9 - i * 0.08
    const geo = new THREE.BoxGeometry(w, 0.12, d)
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({
        color: 0x0a1633,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      })
    )
    mesh.position.y = -1.1 + i * 0.42
    mesh.rotation.y = i * 0.06
    group.add(mesh)

    const edge = new THREE.LineSegments(
      new THREE.EdgesGeometry(geo),
      lineMaterial(i === 4 ? 0x9ff8ff : i % 2 ? VIOLET : 0x4d8bff, 0.6)
    )
    edge.position.copy(mesh.position)
    edge.rotation.y = mesh.rotation.y
    group.add(edge)
    slabs.push({ mesh, edge, baseY: mesh.position.y, phase: i * 0.7 })
  }

  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture(),
      color: 0x3f7bff,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  )
  glow.scale.setScalar(7)
  group.add(glow)

  const dust = makePoints(420, 3.2, 6, 0x88b0ff, 0.05, rng)
  group.add(dust)

  let t = 0
  return {
    group,
    animate(dt) {
      t += dt
      slabs.forEach((s, i) => {
        s.mesh.position.y = s.baseY + Math.sin(t * 0.9 + s.phase) * 0.045
        s.edge.position.y = s.mesh.position.y
        s.mesh.rotation.y = i * 0.06 + Math.sin(t * 0.3 + i) * 0.03
        s.edge.rotation.y = s.mesh.rotation.y
      })
      group.rotation.y = -0.5 + Math.sin(t * 0.24) * 0.08
      dust.rotation.y += dt * 0.012
      glow.material.opacity = 0.28 + Math.sin(t * 0.7) * 0.07
    },
  }
}

function terminalScene() {
  const rng = mulberry32(73)
  const group = new THREE.Group()
  const COUNT = 800
  const pos = new Float32Array(COUNT * 3)
  const col = new Float32Array(COUNT * 3)
  const speeds = new Float32Array(COUNT)
  const bases = []
  const c = new THREE.Color()
  for (let i = 0; i < COUNT; i++) {
    const colIndex = i % 42
    const x = -4.2 + colIndex * 0.205 + (rng() - 0.5) * 0.03
    const y = -2 + rng() * 4.2
    const z = -1.2 + rng() * 1.6
    pos[i * 3] = x
    pos[i * 3 + 1] = y
    pos[i * 3 + 2] = z
    c.setHSL(0.55 + rng() * 0.09, 0.9, rng() > 0.86 ? 0.85 : 0.4)
    col[i * 3] = c.r
    col[i * 3 + 1] = c.g
    col[i * 3 + 2] = c.b
    speeds[i] = 0.4 + rng() * 1.6
    bases.push(y)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  const mat = pointsMaterial(0xffffff, 0.07, 0.7)
  mat.vertexColors = true
  const pts = new THREE.Points(geo, mat)

  const frame = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(9, 5.2)),
    lineMaterial(0x3b6bf0, 0.18)
  )
  frame.position.z = -1.9
  group.add(frame)

  const inner = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(8.6, 4.8)),
    lineMaterial(0x5ef2ff, 0.08)
  )
  inner.position.z = -1.85
  group.add(inner)

  group.add(pts)

  let t = 0
  return {
    group,
    animate(dt) {
      t += dt
      const arr = geo.attributes.position.array
      for (let i = 0; i < COUNT; i++) {
        arr[i * 3 + 1] -= speeds[i] * dt * 0.62
        if (arr[i * 3 + 1] < -2.6) {
          arr[i * 3 + 1] = 2.6
          arr[i * 3] = -4.2 + (i % 42) * 0.205
        }
      }
      geo.attributes.position.needsUpdate = true
      group.rotation.y = 0.16 + Math.sin(t * 0.2) * 0.04
      group.rotation.x = -0.04 + Math.cos(t * 0.17) * 0.02
      frame.material.opacity = 0.12 + Math.sin(t * 0.9) * 0.04
    },
  }
}

function orbitScene() {
  const rng = mulberry32(83)
  const group = new THREE.Group()
  group.rotation.set(0.42, 0.1, 0)

  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.4, 32, 32),
    new THREE.MeshBasicMaterial({ color: 0x3fb4dc })
  )
  group.add(core)
  const coreGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture(),
      color: 0x5ecbff,
      transparent: true,
      opacity: 0.3,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  )
  coreGlow.scale.setScalar(1.3)
  group.add(coreGlow)

  const orbits = []
  const defs = [
    { r: 1.7, rx: 0.3, ry: 0, speed: 0.5, color: CYAN },
    { r: 2.3, rx: 1.1, ry: 0.5, speed: -0.36, color: VIOLET },
    { r: 2.9, rx: -0.6, ry: 0.9, speed: 0.27, color: BLUE },
  ]
  defs.forEach((d, i) => {
    const orbit = new THREE.Group()
    orbit.rotation.set(d.rx, d.ry, 0)
    const ring = ringLine(d.r, d.color, 0.17, 160)
    orbit.add(ring)
    const moon = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture(),
        color: d.color,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    )
    moon.scale.setScalar(0.5)
    moon.position.x = d.r
    orbit.add(moon)
    group.add(orbit)
    orbits.push({ orbit, moon, ...d, phase: i * 2.1 })
  })

  const dust = makePoints(700, 3.4, 7, 0x8fb4ff, 0.055, rng)
  group.add(dust)

  let t = 0
  return {
    group,
    animate(dt) {
      t += dt
      orbits.forEach((o) => {
        o.orbit.rotation.z += dt * o.speed * 0.55
        o.moon.position.x = Math.cos(o.phase + t * o.speed) * o.r
        o.moon.position.y = Math.sin(o.phase + t * o.speed) * o.r
        o.moon.scale.setScalar(0.42 + Math.sin(t * 2 + o.phase) * 0.08)
      })
      core.rotation.y += dt * 0.3
      coreGlow.scale.setScalar(2.45 + Math.sin(t * 1.2) * 0.2)
      dust.rotation.y -= dt * 0.01
    },
  }
}

function collapseScene() {
  const rng = mulberry32(97)
  const group = new THREE.Group()
  const COUNT = 3200
  const pos = new Float32Array(COUNT * 3)
  const col = new Float32Array(COUNT * 3)
  const data = []
  const c = new THREE.Color()
  for (let i = 0; i < COUNT; i++) {
    const a = rng() * Math.PI * 2
    const phi = Math.acos(2 * rng() - 1)
    const r = 2 + Math.pow(rng(), 0.6) * 5.5
    const sp = 0.1 + rng() * 0.25
    const phase = rng() * Math.PI * 2
    data.push({ a, phi, r, sp, phase })
    c.setHSL(0.55 + rng() * 0.14, 0.9, 0.6 + rng() * 0.3)
    col[i * 3] = c.r
    col[i * 3 + 1] = c.g
    col[i * 3 + 2] = c.b
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  const mat = pointsMaterial(0xffffff, 0.07, 0.85)
  mat.vertexColors = true
  const pts = new THREE.Points(geo, mat)
  group.add(pts)

  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 48, 48),
    new THREE.MeshBasicMaterial({
      color: 0x9ff8ff,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  )
  group.add(core)
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture(),
      color: 0x4d8bff,
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  )
  glow.scale.setScalar(5)
  group.add(glow)

  let t = 0
  return {
    group,
    animate(dt) {
      t += dt
      const arr = geo.attributes.position.array
      for (let i = 0; i < COUNT; i++) {
        const d = data[i]
        const cycle = ((t * d.sp + d.phase) % (Math.PI * 2)) / (Math.PI * 2)
        const ease = cycle < 0.72 ? 1 - Math.pow(cycle / 0.72, 1.8) : 0.02 + (cycle - 0.72) * 3.5
        const rr = d.r * (0.12 + ease * 0.88)
        const x = Math.sin(d.phi) * Math.cos(d.a + t * 0.25) * rr
        const y = Math.cos(d.phi) * rr * 0.8
        const z = Math.sin(d.phi) * Math.sin(d.a + t * 0.25) * rr
        arr[i * 3] = x
        arr[i * 3 + 1] = y
        arr[i * 3 + 2] = z
      }
      geo.attributes.position.needsUpdate = true
      group.rotation.y += dt * 0.06
      group.rotation.z = Math.sin(t * 0.2) * 0.05
      glow.material.opacity = 0.55 + Math.sin(t * 1.4) * 0.16
    },
  }
}

/* ─────────────────────────── backdrop ───────────────────────────────── */

export const SCENE_META = {
  core: { anchor: [0, 0.95, 0], scale: 1.0, mobileScale: 0.46, mobileY: 1.3 },
  donut: { anchor: [3.05, 0.75, 0], scale: 0.98, mobileScale: 0.52, mobileY: 1.5 },
  lattice: { anchor: [3.1, 0.1, 0], scale: 0.98, mobileScale: 0.52, mobileY: 1.3 },
  warp: { anchor: [2.1, 0, 0], scale: 1, mobileScale: 0.62, mobileY: 1.1 },
  bars: { anchor: [3.35, 0.1, 0], scale: 0.88, mobileScale: 0.55, mobileY: 1.4 },
  graph: { anchor: [3.15, 0.15, 0], scale: 1.02, mobileScale: 0.55, mobileY: 1.3 },
  stack: { anchor: [3.1, 0.1, 0], scale: 1.02, mobileScale: 0.55, mobileY: 1.3 },
  terminal: { anchor: [3.25, 0.1, 0], scale: 1.0, mobileScale: 0.58, mobileY: 1.2 },
  orbit: { anchor: [0, -0.38, -1.6], scale: 1.0, mobileScale: 0.55, mobileY: 1.1 },
  collapse: { anchor: [0, 0.2, 0], scale: 1.22, mobileScale: 0.62, mobileY: 1.0 },
}

const BUILDERS = {
  core: coreScene,
  donut: donutScene,
  lattice: latticeScene,
  warp: warpScene,
  bars: barsScene,
  graph: graphScene,
  stack: stackScene,
  terminal: terminalScene,
  orbit: orbitScene,
  collapse: collapseScene,
}

export class Backdrop {
  constructor(canvas) {
    this.canvas = canvas
    this.scenes = new Map()
    this.active = null
    this.prev = null
    this.pointer = { x: 0, y: 0, tx: 0, ty: 0 }
    this.running = true
    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    this.isMobile = window.innerWidth < 900
    this.ready = false
    this.introPlayed = false
  }

  init() {
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      })
    } catch (err) {
      console.warn('WebGL unavailable — running without the 3D backdrop.', err)
      this.canvas.style.display = 'none'
      return
    }

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7))
    this.renderer.setSize(window.innerWidth, window.innerHeight, false)
    this.renderer.setClearColor(0x000000, 0)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05

    this.scene = new THREE.Scene()
    this.scene.fog = new THREE.FogExp2(0x04050a, 0.028)

    this.camera = new THREE.PerspectiveCamera(
      45,
      window.innerWidth / window.innerHeight,
      0.1,
      120
    )
    this.camera.position.set(0, 0, 10)

    // Global starfield
    this.stars = new THREE.Group()
    const rng = mulberry32(3)
    this.stars.add(makePoints(1500, 8, 34, 0xa8c4ff, 0.09, rng, 1))
    const far = makePoints(900, 18, 46, 0x5b7cff, 0.06, rng, 1)
    this.stars.add(far)
    this.stars.rotation.x = 0.3
    this.scene.add(this.stars)

    // Build all scenes up-front so transitions are instant.
    Object.entries(BUILDERS).forEach(([name, build]) => {
      const built = build()
      const meta = SCENE_META[name]
      const pivot = new THREE.Group()
      pivot.add(built.group)
      pivot.visible = false
      pivot.scale.setScalar(0.001)
      this.scene.add(pivot)
      this.scenes.set(name, { ...built, pivot, meta })
    })

    // Post processing
    this.composer = new EffectComposer(this.renderer)
    this.composer.addPass(new RenderPass(this.scene, this.camera))
    this.bloom = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.55,
      0.5,
      0.55
    )
    this.composer.addPass(this.bloom)
    this.composer.addPass(new OutputPass())
    this.composer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))

    this.clock = new THREE.Clock()
    this.elapsed = 0

    this._onResize = () => this.resize()
    this._onPointer = (e) => {
      this.pointer.tx = (e.clientX / window.innerWidth) * 2 - 1
      this.pointer.ty = -(e.clientY / window.innerHeight) * 2 + 1
    }
    this._onVisibility = () => {
      if (document.hidden) this.running = false
      else {
        this.running = true
        this.clock.getDelta()
      }
    }
    window.addEventListener('resize', this._onResize)
    window.addEventListener('pointermove', this._onPointer, { passive: true })
    document.addEventListener('visibilitychange', this._onVisibility)

    this.ready = true
    this.activate('core', { immediate: true })
    this.applyLayout('core')
    this._loop()
  }

  resize() {
    if (!this.ready) return
    const w = window.innerWidth
    const h = window.innerHeight
    this.isMobile = w < 900
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(w, h, false)
    this.composer.setSize(w, h)
    const current = this.active
    if (current) this.applyLayout(current.name, true)
  }

  applyLayout(name, instant = false) {
    const scene = this.scenes.get(name)
    if (!scene) return
    const meta = scene.meta
    const mobile = this.isMobile
    const x = mobile ? 0 : meta.anchor[0]
    const y = mobile ? meta.mobileY : meta.anchor[1]
    const z = meta.anchor[2]
    const s = mobile ? meta.mobileScale : meta.scale
    scene.pivot.position.set(x, y, z)
    if (instant) {
      scene.pivot.scale.setScalar(this.active?.name === name ? s : 0.001)
    }
    scene.baseScale = s
  }

  activate(name, { immediate = false } = {}) {
    if (!this.ready) return
    const next = this.scenes.get(name)
    if (!next || (this.active && this.active.name === name)) {
      if (next) this.applyLayout(name, true)
      return
    }

    const prev = this.active
    if (prev) {
      gsap.killTweensOf(prev.pivot.scale)
      gsap.to(prev.pivot.scale, {
        x: 0.001,
        y: 0.001,
        z: 0.001,
        duration: immediate ? 0.01 : 0.55,
        ease: 'power3.in',
        onComplete: () => {
          prev.pivot.visible = false
        },
      })
    }

    this.active = next
    this.active.name = name
    next.pivot.visible = true
    this.applyLayout(name)
    const s = next.baseScale
    gsap.killTweensOf(next.pivot.scale)
    next.pivot.scale.setScalar(immediate ? s : 0.001)
    if (!immediate) {
      gsap.to(next.pivot.scale, {
        x: s,
        y: s,
        z: s,
        duration: 1.15,
        ease: 'expo.out',
      })
    }
    if (next.enter) next.enter()

    gsap.killTweensOf(this.camera.position)
    if (!immediate && !this.reduced) {
      gsap.fromTo(
        this.camera.position,
        { z: 11.2 },
        { z: 10, duration: 1.3, ease: 'expo.out' }
      )
    }
  }

  intro() {
    if (!this.ready || this.introPlayed) return
    this.introPlayed = true
    if (this.reduced) return
    gsap.fromTo(this.camera.position, { z: 15.5 }, { z: 10, duration: 2.6, ease: 'expo.out' })
    const active = this.active
    if (active) {
      gsap.fromTo(
        active.pivot.rotation,
        { y: -0.4, x: 0.18 },
        { y: 0, x: 0, duration: 2.2, ease: 'expo.out' }
      )
    }
  }

  toggle() {
    this.running = !this.running
    if (this.running) this.clock.getDelta()
    return this.running
  }

  _loop = () => {
    requestAnimationFrame(this._loop)
    if (!this.ready) return
    if (!this.running) return

    const dt = Math.min(this.clock.getDelta(), 0.05)
    this.elapsed += dt
    const t = this.elapsed

    this.pointer.x += (this.pointer.tx - this.pointer.x) * Math.min(1, dt * 3)
    this.pointer.y += (this.pointer.ty - this.pointer.y) * Math.min(1, dt * 3)

    if (!this.reduced) {
      this.camera.position.x = this.pointer.x * 0.34
      this.camera.position.y = this.pointer.y * 0.2
      this.camera.rotation.z = this.pointer.x * 0.012
      this.stars.rotation.y = t * 0.004 + this.pointer.x * 0.02
    }
    this.camera.lookAt(0, 0, 0)

    if (this.active && this.active.pivot.visible) {
      this.active.animate(dt, t)
    }

    this.composer.render()
  }

  dispose() {
    window.removeEventListener('resize', this._onResize)
    window.removeEventListener('pointermove', this._onPointer)
    document.removeEventListener('visibilitychange', this._onVisibility)
  }
}
