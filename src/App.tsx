import { lazy, Suspense, useEffect } from "react"
import { HomeRoute, RequireAccount } from "@/components/account"
import { cn } from "@/lib/utils"
import { createBrowserRouter, Navigate, Outlet, RouterProvider, useLocation } from "react-router"
import { keepsPlaying, stop } from "@/audio/playback"
import { NowPlayingBar } from "@/components/now-playing"
import { ArrowLeft } from "lucide-react"
import { Link } from "react-router"
import { setPref } from "@/lib/store"
import { SCALES } from "@/data/labs"
import { AppSidebar } from "@/components/app-sidebar"
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useTheme } from "@/lib/theme"

// Guides and labs load on demand to keep the first load small.
const guides = () => import("@/pages/guides")
const labs = () => import("@/pages/labs")
const InstrumentsPage = lazy(() => guides().then((m) => ({ default: m.InstrumentsPage })))
const PushPage = lazy(() => guides().then((m) => ({ default: m.PushPage })))
const TheoryLab = lazy(() => labs().then((m) => ({ default: m.TheoryLab })))
const EarLab = lazy(() => labs().then((m) => ({ default: m.EarLab })))
const ProgressPage = lazy(() => import("@/pages/progress").then((m) => ({ default: m.ProgressPage })))
const TrackPlannerPage = lazy(() => import("@/pages/progress").then((m) => ({ default: m.TrackPlannerPage })))
const SoundDesignLab = lazy(() => labs().then((m) => ({ default: m.SoundDesignLab })))
const DrumsLab = lazy(() => labs().then((m) => ({ default: m.DrumsLab })))
const MixingLab = lazy(() => labs().then((m) => ({ default: m.MixingLab })))
const SequencerLab = lazy(() => labs().then((m) => ({ default: m.SequencerLab })))
const StemAnalyzerLab = lazy(() => labs().then((m) => ({ default: m.StemAnalyzerLab })))
const LoudnessLab = lazy(() => labs().then((m) => ({ default: m.LoudnessLab })))
const ProgressionLab = lazy(() => labs().then((m) => ({ default: m.ProgressionLab })))
const LoopLab = lazy(() => labs().then((m) => ({ default: m.LoopLab })))
const MelodyLab = lazy(() => labs().then((m) => ({ default: m.MelodyLab })))
const SamplerLab = lazy(() => labs().then((m) => ({ default: m.SamplerLab })))

const SprintPage = lazy(() => import("@/pages/sprint").then((m) => ({ default: m.SprintPage })))
const PlanPage = lazy(() => import("@/pages/plan").then((m) => ({ default: m.PlanPage })))
const SettingsPage = lazy(() => import("@/pages/settings").then((m) => ({ default: m.SettingsPage })))
const PlayAlongPage = lazy(() => import("@/pages/play-along").then((m) => ({ default: m.PlayAlongPage })))
const TodayPage = lazy(() => import("@/pages/today").then((m) => ({ default: m.TodayPage })))
const PracticeModePage = lazy(() => import("@/pages/practice-mode").then((m) => ({ default: m.PracticeModePage })))
const FlashcardsPage = lazy(() => import("@/pages/flashcards").then((m) => ({ default: m.FlashcardsPage })))
const GenresPage = lazy(() => import("@/pages/genres").then((m) => ({ default: m.GenresPage })))
const ArtistsPage = lazy(() => import("@/pages/artists").then((m) => ({ default: m.ArtistsPage })))
const GenrePage = lazy(() => import("@/pages/genres").then((m) => ({ default: m.GenrePage })))
const NotebookPage = lazy(() => import("@/pages/notebook").then((m) => ({ default: m.NotebookPage })))
const NotebookTrackPage = lazy(() => import("@/pages/notebook").then((m) => ({ default: m.NotebookTrackPage })))
const HomePage = lazy(() => import("@/pages/home").then((m) => ({ default: m.HomePage })))
/** A moved page: go to its new home, keeping any #anchor. */
function Redirect({ to }: { to: string }) {
  const { hash } = useLocation()
  return <Navigate to={to + hash} replace />
}

function Layout() {
  useTheme()
  const { pathname, hash, search } = useLocation()
  const q = new URLSearchParams(search)
  // Links from a day's plan can set the key: ?key=9&scale=minor.
  const keyParam = q.get("key"), scaleParam = q.get("scale")
  useEffect(() => {
    if (keyParam !== null && /^\d+$/.test(keyParam) && +keyParam < 12) setPref("root", +keyParam)
    if (scaleParam && SCALES.some((s) => s.id === scaleParam)) setPref("scale", scaleParam)
  }, [keyParam, scaleParam])
  const fromDay = q.get("from") === "today" ? q.get("session") : null
  const fromToday = q.get("from") === "today"
  useEffect(() => {
    if (!keepsPlaying()) stop()
    if (!hash) window.scrollTo(0, 0)
  }, [pathname, hash])
  // Anchors like #pat-techno: wait for lazy pages to render, then scroll to and highlight the target.
  useEffect(() => {
    if (!hash || search.includes("tab=")) return
    const id = decodeURIComponent(hash.slice(1))
    let tries = 0, raf = 0
    const find = () => {
      const el = document.getElementById(id)
      if (el) {
        el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" })
        el.focus({ preventScroll: true })
        el.dataset.flash = "true"
        setTimeout(() => { el.dataset.flash = "false" }, 1400)
      } else if (tries++ < 120) raf = requestAnimationFrame(find)
    }
    raf = requestAnimationFrame(find)
    return () => cancelAnimationFrame(raf)
  }, [pathname, hash, search])
  // ?embed=1: just the page, for showing a tool inside practice mode.
  if (q.get("embed") === "1") return (
    <TooltipProvider delayDuration={300}>
      <main className="w-full px-4 py-6 sm:px-6">
        <Suspense fallback={<p className="text-muted-foreground text-sm">Loading…</p>}><Outlet /></Suspense>
      </main>
    </TooltipProvider>
  )
  return (
    <TooltipProvider delayDuration={300}>
      <SidebarProvider>
        <AppSidebar />
        <SidebarInset>
          <header className="sticky top-0 z-20 flex h-12 items-center gap-2 border-b bg-background/90 px-4 backdrop-blur md:hidden">
            <SidebarTrigger aria-label="Open navigation" />
            <span className="font-display font-medium">Music Lab</span>
          </header>
          <main className={cn("mx-auto w-full px-4 py-8 sm:px-6 lg:px-10 lg:py-10", /^\/notebook\/[^/]+$/.test(pathname) ? "max-w-[1600px]" : "max-w-6xl")}>
            {fromToday && pathname !== "/today" && (
              <Link to={fromDay ? `/today?session=${fromDay}` : "/today"} className="text-muted-foreground mb-6 inline-flex items-center gap-1 text-sm hover:underline"><ArrowLeft className="size-4" />Back to {fromDay ? "that session’s" : "today’s"} plan</Link>
            )}
            <Suspense fallback={<p className="text-muted-foreground text-sm">Loading…</p>}>
              <Outlet />
            </Suspense>
          </main>
          <NowPlayingBar />
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  )
}

function NotFound() {
  return (
    <div className="max-w-xl space-y-4">
      <h1 className="text-title font-medium">Page not found</h1>
      <p className="text-pretty">That page doesn’t exist, or it has moved. Press Ctrl K (⌘K on a Mac) to search every page, sound and pattern, or go to <Link className="underline" to="/">your home page</Link>.</p>
    </div>
  )
}

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: "/", element: <HomeRoute dashboard={<Navigate to="/today" replace />} home={<HomePage />} /> },
      { path: "/progress", element: <ProgressPage /> },
      { path: "/today", element: <RequireAccount what="today’s session"><TodayPage /></RequireAccount> },
      { path: "/today/practice", element: <RequireAccount what="practice mode"><PracticeModePage /></RequireAccount> },
      { path: "/sprints/:n", element: <RequireAccount what="your sprints"><SprintPage /></RequireAccount> },
      { path: "/exports", element: <Redirect to="/progress?tab=exports" /> },
      { path: "/practice", element: <Redirect to="/progress?tab=log" /> },
      { path: "/flashcards", element: <RequireAccount what="your flashcards"><FlashcardsPage /></RequireAccount> },
      { path: "/plan", element: <PlanPage /> },
      { path: "/planner", element: <TrackPlannerPage /> },
      { path: "/review", element: <Redirect to="/progress?tab=review" /> },
      { path: "/notebook", element: <RequireAccount what="your reference notebook"><NotebookPage /></RequireAccount> },
      { path: "/notebook/:id", element: <RequireAccount what="your reference notebook"><NotebookTrackPage /></RequireAccount> },
      { path: "/labs/theory", element: <TheoryLab /> },
      { path: "/labs/ear", element: <EarLab /> },
      { path: "/labs/play-along", element: <PlayAlongPage /> },
      { path: "/labs/sound-design", element: <SoundDesignLab /> },
      { path: "/labs/synths", element: <Redirect to="/labs/sound-design?tab=basics" /> },
      { path: "/labs/drums", element: <DrumsLab /> },
      { path: "/labs/arrangement", element: <Redirect to="/planner?tab=examples" /> },
      { path: "/labs/mixing", element: <MixingLab /> },
      { path: "/labs/sequencer", element: <SequencerLab /> },
      { path: "/labs/stem-analyzer", element: <StemAnalyzerLab /> },
      { path: "/labs/loudness", element: <LoudnessLab /> },
      { path: "/labs/timing", element: <Redirect to="/labs/drums?tab=timing" /> },
      { path: "/labs/progressions", element: <ProgressionLab /> },
      { path: "/labs/loop-builder", element: <LoopLab /> },
      { path: "/labs/melody", element: <MelodyLab /> },
      { path: "/labs/sampler", element: <SamplerLab /> },
      { path: "/genres", element: <GenresPage /> },
      { path: "/genres/:id", element: <GenrePage /> },
      { path: "/artists", element: <ArtistsPage /> },
      { path: "/instruments", element: <InstrumentsPage /> },
      { path: "/push", element: <PushPage /> },
      { path: "/settings", element: <SettingsPage /> },
      { path: "*", element: <NotFound /> },
    ],
  },
])

export default function App() {
  return <RouterProvider router={router} />
}
