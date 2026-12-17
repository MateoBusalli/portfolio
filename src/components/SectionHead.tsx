import { Reveal } from "@/components/Reveal"

/* En-tête de section : index discret, libellé accent, titre serré. */
export function SectionHead({
  num,
  kicker,
  title,
  lead,
}: {
  num?: string
  kicker: string
  title: string
  lead?: string
}) {
  return (
    <Reveal className="mb-10 sm:mb-12">
      <span className="eyebrow">
        {num && <span className="mr-2 text-faint">{num}</span>}
        {kicker}
      </span>
      <h2 className="display mt-2 text-3xl sm:text-4xl">{title}</h2>
      {lead && (
        <p className="mt-3 max-w-2xl text-[0.95rem] leading-relaxed text-muted-foreground">
          {lead}
        </p>
      )}
    </Reveal>
  )
}
