import * as THREE from "three"

/** Pas de reflets spéculaires des lumières (points brillants sur la chaussée
    mouillée, les carrosseries, les vitres) : seul l'éclairage diffus reste. */
export function noSpecular(mat: THREE.Material) {
  const m = mat as THREE.MeshStandardMaterial
  if (!m.isMeshStandardMaterial || m.userData.noSpec) return
  m.userData.noSpec = true
  const prev = m.onBeforeCompile
  m.onBeforeCompile = (sh, r) => {
    prev?.call(m, sh, r)
    sh.fragmentShader = sh.fragmentShader.replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n  reflectedLight.directSpecular = vec3(0.0);")
  }
  const key = m.customProgramCacheKey.bind(m)
  m.customProgramCacheKey = () => key() + "|nospec"
  m.needsUpdate = true
}
