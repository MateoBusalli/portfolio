/* Élément DOM projeté sur une surface 3D (portable, téléphone). */
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from "react"
import { PHONE_SCREEN_RADIUS, portalEls, portalPixelSize, SURFACES } from "./portals"
// applis du portable et du téléphone : chargées à part (pas au premier affichage)
export const loadPortalViews = () => import("./PortalViews")
const LaptopDesktop = lazy(() => loadPortalViews().then((m) => ({ default: m.LaptopDesktop })))
const PhoneChat = lazy(() => loadPortalViews().then((m) => ({ default: m.PhoneChat })))

function useViewport() {
  const [vp, setVp] = useState({ w: window.innerWidth, h: window.innerHeight })
  useEffect(() => {
    const on = () => setVp({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener("resize", on)
    return () => window.removeEventListener("resize", on)
  }, [])
  return vp
}

export function PortalSurface({ id, closing, children }: { id: string; closing: boolean; children?: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const vp = useViewport()
  const spec = SURFACES[id]
  const { w, h } = portalPixelSize(id, vp.w, vp.h)
  const designH = (spec.design * spec.h) / spec.w

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    portalEls.set(id, el)
    return () => {
      if (portalEls.get(id) === el) portalEls.delete(id)
    }
  }, [id])

  return (
    <div
      ref={ref}
      data-w={w}
      data-h={h}
      className={`portal-surface ${closing ? "is-closing" : ""} portal-${id}`}
      style={{ width: w, height: h, borderRadius: id === "contact" ? (PHONE_SCREEN_RADIUS / spec.w) * w : 0 }}
    >
      <div style={{ width: spec.design, height: designH, zoom: w / spec.design }}>
        <Suspense fallback={null}>
          {id === "projets" && <LaptopDesktop />}
          {id === "contact" && <PhoneChat />}
        </Suspense>
        {children}
      </div>
    </div>
  )
}
