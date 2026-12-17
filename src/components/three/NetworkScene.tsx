/* Graphe de connaissances 3D : de vraies entités (pages, projets,
   compétences) reliées par de vraies relations, façon analyse de liens.
   Les pages forment une couronne fixe ; projets et compétences sont
   placés par un petit layout à ressorts, déterministe.
   Les étiquettes sont des divs projetés manuellement (pas de portail
   drei <Html> : son démontage casse au changement de route).
   Chargé en lazy : le reste du site ne paie pas three.js. */
import { useMemo, useRef, useState } from "react"
import { Canvas, useFrame, useThree } from "@react-three/fiber"
import { OrbitControls } from "@react-three/drei"
import * as THREE from "three"
import type { GraphNodeKind } from "@/data/graph"

export interface SceneNode {
  id: string
  label: string
  kind: GraphNodeKind
  action?: string
}

interface NetworkSceneProps {
  nodes: SceneNode[]
  edges: [string, string][]
  onSelect: (action: string) => void
  interactive: boolean
  paused: boolean
}

const DUST = new THREE.Color("#aeb4c4")
const BLUE = new THREE.Color("#677ff2")
const BLUE_SOFT = new THREE.Color("#7d8cd8")
const BLUE_BRIGHT = new THREE.Color("#a5b6ff")
const SKILL = new THREE.Color("#8f97b8")

/* Apparence par type de nœud */
const KIND_STYLE: Record<
  GraphNodeKind,
  {
    size: number
    hoverSize: number
    color: THREE.Color
    halo: boolean
    hitRadius: number
    labelSize: number
    labelColor: string
    labelOffset: number
  }
> = {
  page: {
    size: 0.085,
    hoverSize: 0.15,
    color: BLUE,
    halo: true,
    hitRadius: 0.3,
    labelSize: 12,
    labelColor: "#8e8e97",
    labelOffset: 0.26,
  },
  project: {
    size: 0.052,
    hoverSize: 0.095,
    color: BLUE_SOFT,
    halo: false,
    hitRadius: 0.2,
    labelSize: 11,
    labelColor: "#70707a",
    labelOffset: 0.17,
  },
  skill: {
    size: 0.034,
    hoverSize: 0.034,
    color: SKILL,
    halo: false,
    hitRadius: 0,
    labelSize: 10,
    labelColor: "#5c5c66",
    labelOffset: 0.13,
  },
}

/* Flottement vertical commun (scène + étiquettes) */
const floatY = (t: number) => Math.sin(t * 0.45) * 0.1

/* PRNG déterministe : le graphe est identique à chaque visite */
function mulberry32(seed: number) {
  return function () {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface GraphData {
  positions: THREE.Vector3[] // nœuds étiquetés puis nuage ambiant
  nodeCount: number
  edges: [number, number][] // arêtes entre nœuds étiquetés
  linePositions: Float32Array
  dustLinePositions: Float32Array
}

function buildGraph(
  nodes: SceneNode[],
  edgeIds: [string, string][],
  ambientCount: number
): GraphData {
  const rand = mulberry32(0x4d42) // "MB"
  const idx = new Map(nodes.map((n, i) => [n.id, i]))
  const edges: [number, number][] = []
  for (const [a, b] of edgeIds) {
    const ia = idx.get(a)
    const ib = idx.get(b)
    if (ia !== undefined && ib !== undefined) {
      edges.push(ia < ib ? [ia, ib] : [ib, ia])
    }
  }

  const positions: THREE.Vector3[] = new Array(nodes.length)

  // Pages : couronne fixe, légèrement hors plan
  const golden = Math.PI * (3 - Math.sqrt(5))
  let pageIdx = 0
  nodes.forEach((node, i) => {
    if (node.kind !== "page") return
    const a = pageIdx * golden * 2.4 + 0.7
    const r = 2.15 + rand() * 0.4
    positions[i] = new THREE.Vector3(
      Math.cos(a) * r,
      (rand() - 0.5) * 1.4,
      Math.sin(a) * r
    )
    pageIdx++
  })

  // Projets et compétences : départ aléatoire dans le volume
  nodes.forEach((node, i) => {
    if (node.kind === "page") return
    const a = rand() * Math.PI * 2
    const r = 0.9 + Math.sqrt(rand()) * 1.8
    positions[i] = new THREE.Vector3(
      Math.cos(a) * r,
      (rand() - 0.5) * 1.9,
      Math.sin(a) * r
    )
  })

  // Relaxation : ressorts sur les arêtes, répulsion entre tous les
  // nœuds étiquetés. Les pages restent fixes (couronne stable).
  const movable = nodes.map((n) => n.kind !== "page")
  const force = positions.map(() => new THREE.Vector3())
  const delta = new THREE.Vector3()
  const REST = 1.05
  for (let iter = 0; iter < 90; iter++) {
    force.forEach((f) => f.set(0, 0, 0))
    for (let i = 0; i < positions.length; i++) {
      for (let j = i + 1; j < positions.length; j++) {
        delta.subVectors(positions[i], positions[j])
        const d2 = Math.max(delta.lengthSq(), 0.01)
        const rep = Math.min(0.22 / d2, 0.6)
        delta.normalize().multiplyScalar(rep)
        force[i].add(delta)
        force[j].sub(delta)
      }
    }
    for (const [a, b] of edges) {
      delta.subVectors(positions[b], positions[a])
      const d = Math.max(delta.length(), 0.001)
      const pull = (d - REST) * 0.06
      delta.normalize().multiplyScalar(pull)
      force[a].add(delta)
      force[b].sub(delta)
    }
    for (let i = 0; i < positions.length; i++) {
      if (!movable[i]) continue
      force[i].clampLength(0, 0.12)
      positions[i].add(force[i])
      // garde le nuage dans le cadre
      const r = Math.hypot(positions[i].x, positions[i].z)
      if (r > 3.2) {
        positions[i].x *= 3.2 / r
        positions[i].z *= 3.2 / r
      }
      positions[i].y = THREE.MathUtils.clamp(positions[i].y, -1.5, 1.5)
    }
  }

  const nodeCount = nodes.length

  // Nuage ambiant : volume aplati, purement décoratif
  for (let i = 0; i < ambientCount; i++) {
    const a = rand() * Math.PI * 2
    const r = Math.sqrt(rand()) * 3.4
    positions.push(
      new THREE.Vector3(
        Math.cos(a) * r,
        (rand() - 0.5) * 2.4,
        Math.sin(a) * r
      )
    )
  }

  // Arêtes du nuage : chaque poussière reliée à ses 2 plus proches
  const dustEdges: [number, number][] = []
  for (let i = nodeCount; i < positions.length; i++) {
    const dists: { j: number; d: number }[] = []
    for (let j = nodeCount; j < positions.length; j++) {
      if (i === j) continue
      dists.push({ j, d: positions[i].distanceToSquared(positions[j]) })
    }
    dists.sort((x, y) => x.d - y.d)
    for (let m = 0; m < 2; m++) {
      const j = dists[m].j
      if (i < j) dustEdges.push([i, j])
    }
  }

  const toBuffer = (list: [number, number][]) => {
    const buf = new Float32Array(list.length * 6)
    list.forEach(([a, b], k) => {
      buf.set(
        [positions[a].x, positions[a].y, positions[a].z,
         positions[b].x, positions[b].y, positions[b].z],
        k * 6
      )
    })
    return buf
  }

  return {
    positions,
    nodeCount,
    edges,
    linePositions: toBuffer(edges),
    dustLinePositions: toBuffer(dustEdges),
  }
}

/* Impulsion voyageant le long d'une arête réelle */
function Pulses({ graph, count }: { graph: GraphData; count: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null)
  const state = useMemo(() => {
    const rand = mulberry32(0xca5e)
    return Array.from({ length: count }, () => ({
      edge: Math.floor(rand() * graph.edges.length),
      t: rand(),
      speed: 0.25 + rand() * 0.5,
    }))
  }, [graph, count])
  const dummy = useMemo(() => new THREE.Object3D(), [])

  useFrame((_, dt) => {
    if (!mesh.current) return
    const d = Math.min(dt, 0.05)
    state.forEach((p, i) => {
      p.t += d * p.speed
      if (p.t >= 1) {
        p.t = 0
        p.edge = Math.floor(Math.random() * graph.edges.length)
      }
      const [a, b] = graph.edges[p.edge]
      dummy.position.lerpVectors(
        graph.positions[a],
        graph.positions[b],
        p.t
      )
      // léger renflement au milieu du trajet
      const s = 0.024 * (0.6 + Math.sin(p.t * Math.PI) * 0.6)
      dummy.scale.setScalar(s)
      dummy.updateMatrix()
      mesh.current!.setMatrixAt(i, dummy.matrix)
    })
    mesh.current.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, count]}>
      <sphereGeometry args={[1, 10, 10]} />
      <meshBasicMaterial color={BLUE_BRIGHT} transparent opacity={0.85} />
    </instancedMesh>
  )
}

/* Nœud étiqueté ; cliquable s'il porte une action */
function GraphNode({
  node,
  position,
  hovered,
  onHover,
  onClick,
}: {
  node: SceneNode
  position: THREE.Vector3
  hovered: boolean
  onHover: (h: boolean) => void
  onClick: () => void
}) {
  const style = KIND_STYLE[node.kind]
  const clickable = Boolean(node.action)
  const mesh = useRef<THREE.Mesh>(null)

  useFrame(() => {
    if (!mesh.current) return
    const target = hovered && clickable ? style.hoverSize : style.size
    const s = mesh.current.scale.x
    mesh.current.scale.setScalar(s + (target - s) * 0.18)
  })

  const over = (e: { stopPropagation: () => void }) => {
    e.stopPropagation()
    onHover(true)
    if (clickable) document.body.style.cursor = "pointer"
  }
  const out = () => {
    onHover(false)
    document.body.style.cursor = ""
  }
  const click = (e: { stopPropagation: () => void }) => {
    e.stopPropagation()
    if (clickable) onClick()
  }

  const handlers = clickable
    ? { onClick: click, onPointerOver: over, onPointerOut: out }
    : {}

  return (
    <group position={position}>
      <mesh ref={mesh} scale={style.size} {...handlers}>
        <sphereGeometry args={[1, 20, 20]} />
        <meshBasicMaterial
          color={hovered && clickable ? BLUE_BRIGHT : style.color}
        />
      </mesh>
      {style.halo && (
        <mesh scale={hovered ? 0.3 : 0.2}>
          <sphereGeometry args={[1, 16, 16]} />
          <meshBasicMaterial
            color={BLUE}
            transparent
            opacity={hovered ? 0.22 : 0.12}
            depthWrite={false}
          />
        </mesh>
      )}
      {clickable && style.hitRadius > 0 && (
        <mesh visible={false} {...handlers}>
          <sphereGeometry args={[style.hitRadius, 8, 8]} />
        </mesh>
      )}
    </group>
  )
}

function Constellation({
  graph,
  nodes,
  hoveredIdx,
  onHover,
  onSelect,
}: {
  graph: GraphData
  nodes: SceneNode[]
  hoveredIdx: number
  onHover: (i: number, h: boolean) => void
  onSelect: (action: string) => void
}) {
  // Flottement vertical doux de l'ensemble
  const groupRef = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (groupRef.current) {
      groupRef.current.position.y = floatY(clock.elapsedTime)
    }
  })

  // Nuage ambiant instancié
  const ambientMesh = useRef<THREE.InstancedMesh>(null)
  const ambientCount = graph.positions.length - graph.nodeCount
  const ambientMatrices = useMemo(() => {
    const rand = mulberry32(0xa11b)
    const dummy = new THREE.Object3D()
    const mats: THREE.Matrix4[] = []
    for (let i = graph.nodeCount; i < graph.positions.length; i++) {
      dummy.position.copy(graph.positions[i])
      dummy.scale.setScalar(0.018 + rand() * 0.026)
      dummy.rotation.set(rand() * 3, rand() * 3, 0)
      dummy.updateMatrix()
      mats.push(dummy.matrix.clone())
    }
    return mats
  }, [graph])

  return (
    <group ref={groupRef}>
      <instancedMesh
        ref={(m) => {
          if (m && ambientMatrices.length) {
            ambientMatrices.forEach((mat, i) => m.setMatrixAt(i, mat))
            m.instanceMatrix.needsUpdate = true
          }
          ambientMesh.current = m
        }}
        args={[undefined, undefined, ambientCount]}
      >
        <sphereGeometry args={[1, 8, 8]} />
        <meshBasicMaterial color={DUST} transparent opacity={0.4} />
      </instancedMesh>

      {/* arêtes décoratives du nuage */}
      <lineSegments>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[graph.dustLinePositions, 3]}
          />
        </bufferGeometry>
        <lineBasicMaterial color={DUST} transparent opacity={0.06} />
      </lineSegments>

      {/* relations réelles, un cran plus visibles */}
      <lineSegments>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[graph.linePositions, 3]}
          />
        </bufferGeometry>
        <lineBasicMaterial color={BLUE_SOFT} transparent opacity={0.16} />
      </lineSegments>

      <Pulses graph={graph} count={7} />

      {nodes.map((node, i) => (
        <GraphNode
          key={node.id}
          node={node}
          position={graph.positions[i]}
          hovered={hoveredIdx === i}
          onHover={(h) => onHover(i, h)}
          onClick={() => node.action && onSelect(node.action)}
        />
      ))}
    </group>
  )
}

/* Projette chaque nœud étiqueté en coordonnées écran */
function LabelProjector({
  graph,
  nodes,
  labelRefs,
}: {
  graph: GraphData
  nodes: SceneNode[]
  labelRefs: React.RefObject<(HTMLDivElement | null)[]>
}) {
  const { camera, size } = useThree()
  const v = useMemo(() => new THREE.Vector3(), [])

  useFrame(({ clock }) => {
    const oy = floatY(clock.elapsedTime)
    const compact = size.width < 640
    for (let i = 0; i < nodes.length; i++) {
      const el = labelRefs.current[i]
      if (!el) continue
      // sur mobile, seules les pages sont étiquetées
      if (compact && nodes[i].kind !== "page") {
        el.style.opacity = "0"
        continue
      }
      v.copy(graph.positions[i])
      v.y += KIND_STYLE[nodes[i].kind].labelOffset + oy
      v.project(camera)
      if (v.z > 1) {
        el.style.opacity = "0"
        continue
      }
      const x = (v.x * 0.5 + 0.5) * size.width
      const y = (-v.y * 0.5 + 0.5) * size.height
      el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`
      el.style.opacity = "1"
    }
  })

  return null
}

export default function NetworkScene({
  nodes,
  edges,
  onSelect,
  interactive,
  paused,
}: NetworkSceneProps) {
  const graph = useMemo(
    () => buildGraph(nodes, edges, 60),
    [nodes, edges]
  )
  const labelRefs = useRef<(HTMLDivElement | null)[]>([])
  const [hoveredIdx, setHoveredIdx] = useState(-1)

  const onHover = (i: number, h: boolean) =>
    setHoveredIdx((prev) => (h ? i : prev === i ? -1 : prev))

  return (
    <div className="relative h-full w-full">
      <Canvas
        dpr={[1, 1.5]}
        frameloop={paused ? "demand" : "always"}
        camera={{ position: [0, 1.1, 6.2], fov: 46 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        style={{ touchAction: "pan-y" }}
      >
        <Constellation
          graph={graph}
          nodes={nodes}
          hoveredIdx={hoveredIdx}
          onHover={onHover}
          onSelect={onSelect}
        />
        <LabelProjector graph={graph} nodes={nodes} labelRefs={labelRefs} />
        <OrbitControls
          enabled={interactive}
          enableZoom={false}
          enablePan={false}
          autoRotate={!paused}
          autoRotateSpeed={0.55}
          enableDamping
          dampingFactor={0.08}
          minPolarAngle={Math.PI * 0.25}
          maxPolarAngle={Math.PI * 0.72}
        />
      </Canvas>

      {/* Étiquettes : divs projetés, hors du cycle de vie du Canvas */}
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden"
        aria-hidden="true"
      >
        {nodes.map((node, i) => {
          const style = KIND_STYLE[node.kind]
          const active = hoveredIdx === i && Boolean(node.action)
          return (
            <div
              key={node.id}
              ref={(el) => {
                labelRefs.current[i] = el
              }}
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                opacity: 0,
                fontSize: `${style.labelSize}px`,
                fontWeight: node.kind === "page" ? 500 : 400,
                letterSpacing: "0.01em",
                whiteSpace: "nowrap",
                color: active ? "#c3ceff" : style.labelColor,
                borderBottom: active
                  ? "1px solid #8ba0ff"
                  : "1px solid transparent",
                paddingBottom: "2px",
                transition: "color 0.2s ease, border-color 0.2s ease",
                willChange: "transform",
              }}
            >
              {node.label}
            </div>
          )
        })}
      </div>
    </div>
  )
}
