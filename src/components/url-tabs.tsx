import { useEffect, useRef, type ReactNode } from "react"
import { useLocation, useSearchParams } from "react-router"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { stop } from "@/audio/playback"

/** Tabs whose selection lives in ?tab=, so links can open a specific tab and anchor. */
/**
 * `anchors` maps the start of an anchor id to the tab that holds it, so an old link
 * like #sound-wave-pad (with no ?tab=) still opens the right tab.
 */
export function UrlTabs({ tabs, label, anchors = [] }: { tabs: [string, string, ReactNode][]; label: string; anchors?: [string, string][] }) {
  const [params, setParams] = useSearchParams()
  const { hash } = useLocation()
  const fromHash = hash ? anchors.find(([pre]) => decodeURIComponent(hash.slice(1)).startsWith(pre))?.[1] : undefined
  const tab = tabs.some((t) => t[0] === params.get("tab")) ? params.get("tab")! : fromHash && tabs.some((t) => t[0] === fromHash) ? fromHash : tabs[0][0]

  // On narrow screens the tab row scrolls; keep the active tab in view.
  const listRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const row = listRef.current, el = row?.querySelector<HTMLElement>("[data-state=active]")
    if (row && el) row.scrollLeft = Math.max(0, el.offsetLeft - row.clientWidth / 2 + el.offsetWidth / 2)
  }, [tab])

  // Scroll to and flash an anchor like #gl-lfo after the tab renders.
  useEffect(() => {
    if (!hash) return
    const id = decodeURIComponent(hash.slice(1))
    const raf = requestAnimationFrame(() => {
      const el = document.getElementById(id)
      if (!el) return
      el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" })
      el.focus({ preventScroll: true })
      el.dataset.flash = "true"
      setTimeout(() => { el.dataset.flash = "false" }, 1400)
    })
    return () => cancelAnimationFrame(raf)
  }, [hash, tab])

  return (
    <Tabs
      value={tab}
      onValueChange={(v) => {
        stop()
        setParams({ tab: v })
      }}
      className="gap-8"
    >
      <div ref={listRef} className="relative -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <TabsList aria-label={label} className="w-max min-w-full">
          {tabs.map(([v, l]) => <TabsTrigger key={v} value={v}>{l}</TabsTrigger>)}
        </TabsList>
      </div>
      {tabs.map(([v, , node]) => <TabsContent key={v} value={v}>{node}</TabsContent>)}
    </Tabs>
  )
}
