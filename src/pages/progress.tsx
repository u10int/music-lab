import { ArrangementMap } from "@/components/labs/arrangement-map"
import { RequireAccount } from "@/components/account"
import { Block, InTab, PageHeader } from "@/components/page"
import { UrlTabs } from "@/components/url-tabs"
import { Dashboard } from "./dashboard"
import { ExportsPage } from "./exports"
import { PlannerPage } from "./planner"
import { PracticePage } from "./practice"
import { ReviewPage } from "./review"

/** Where the 12 weeks stand: the sprint, the practice log, the weekly review and Sunday exports. */
export function ProgressPage() {
  return (
    <div className="space-y-10">
      <PageHeader title="Progress">Where you are in the 12 weeks, the time you’ve put in, your weekly review and the exports you’ve shipped.</PageHeader>
      <RequireAccount what="your progress">
        <InTab.Provider value={true}>
          <UrlTabs label="Progress sections" tabs={[
            ["overview", "Overview", <Dashboard key="overview" />],
            ["log", "Practice log", <PracticePage key="log" />],
            ["review", "Weekly review", <ReviewPage key="review" />],
            ["exports", "Exports", <ExportsPage key="exports" />],
          ]} />
        </InTab.Provider>
      </RequireAccount>
    </div>
  )
}

/** Your own track plan, next to the example arrangements it starts from. */
export function TrackPlannerPage() {
  return (
    <div className="space-y-10">
      <PageHeader title="Track planner">Plan your track’s sections, energy and which parts play where, starting from how tracks in each genre are laid out.</PageHeader>
      <InTab.Provider value={true}>
        <UrlTabs label="Track planner sections" tabs={[
          ["plan", "Your plan", <RequireAccount key="plan" what="your track plan"><PlannerPage /></RequireAccount>],
          ["examples", "Example arrangements", <Block key="examples" title="How tracks are laid out" description="How tracks in each genre are laid out, and what enters and leaves in each section. Play it, change it, and turn it into your own track plan."><ArrangementMap /></Block>],
        ]} />
      </InTab.Provider>
    </div>
  )
}
