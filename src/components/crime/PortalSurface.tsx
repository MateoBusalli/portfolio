/* Élément DOM projeté sur une surface 3D (portable, téléphone). */
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { PHONE_SCREEN_RADIUS, portalEls, portalPixelSize, SURFACES } from "./portals"
import { LaptopDesktop, PhoneChat } from "./PortalViews"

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
        {id === "projets" && <LaptopDesktop />}
        {id === "contact" && <PhoneChat />}
        {children}
      </div>
    </div>
  )
}
