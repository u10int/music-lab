import { Block, PageHeader } from "@/components/page"
import { TermGrid } from "@/components/push/recording"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

const ext = { target: "_blank", rel: "noopener", className: "underline" }

export function PlanPage() {
  return (
    <div className="space-y-10">
      <PageHeader title="How the plan works">Six sprints of 14 sessions, done in order at your own pace, and what to leave alone until they're done.</PageHeader>
      <Block title="Rules">
        <TermGrid items={[
          ["One goal per sprint", "A tutorial that doesn't serve this sprint's goal gets bookmarked for later."],
          ["Push first", "Use the mouse only for what the sprint allows."],
          ["Small palette", "Stock Live devices plus your Splice library. No new plugins for 12 weeks."],
          ["Ship every week of sessions", "At the end of each block of seven sessions, export something, even 30 seconds, to a dated folder."],
          ["Sessions, not dates", "Finish a session and the next one is up, whether that's tomorrow or next week. Nothing piles up if you miss a day; skipped sessions stay open if you want to go back."],
          ["Start from your template", "From Sprint 1 on, every session opens your default set."],
        ]} />
      </Block>
      <Block title="The session rhythm" description="Each block of seven sessions follows the same order. Every session starts with a short warm-up that changes from session to session.">
        <Table className="max-w-3xl">
          <TableHeader><TableRow><TableHead>Session</TableHead><TableHead>Time</TableHead><TableHead>What you do</TableHead></TableRow></TableHeader>
          <TableBody>
            {[["1. Learn", "1 hr", "Learn the block's one new skill, then try it once"], ["2–4. Practice", "1 hr each", "15 min Push warm-up, 45 min on the sprint deliverable"], ["5. Reference", "1 hr", "Recreate one idea from a reference track"], ["6. Build", "2–3 hr", "Make the deliverable, no new learning"], ["7. Build", "1–2 hr", "Finish and export, then log what worked, what was slow, next question"]].map(([a, b, c]) => (
              <TableRow key={a}><TableCell className="font-medium">{a}</TableCell><TableCell className="tabular-nums">{b}</TableCell><TableCell className="whitespace-normal">{c}</TableCell></TableRow>
            ))}
          </TableBody>
        </Table>
      </Block>
      <div className="grid gap-10 md:grid-cols-2">
        <Block title="Park these until week 12">
          <ul className="list-disc space-y-1.5 pl-5 text-sm">
            <li>Live 13 beta and new Push 3 features (full release expected early 2027)</li>
            <li>Push 3 Standalone workflows, MPE and expressive pad playing</li>
            <li>Max for Live, modular/CV, generative MIDI tools</li>
            <li>Buying plugins, sample packs or hardware</li>
            <li>Mastering as its own discipline</li>
          </ul>
        </Block>
        <Block title="One resource per need">
          <ul className="list-disc space-y-1.5 pl-5 text-sm">
            <li>Push reference: the Push manual in Live's Help menu</li>
            <li>Theory on the grid: <a href="https://learningmusic.ableton.com" {...ext}>Learning Music</a></li>
            <li>Synth basics: <a href="https://learningsynths.ableton.com" {...ext}>Learning Synths</a></li>
            <li>Built-in lessons: Help › Help View in Live</li>
            <li>Creative ruts: <a href="https://www.ableton.com/en/blog/one-thing-leads-to-another-100-music-making-inspirations/" {...ext}>Ableton's One Thing videos</a>, 100 short tips from working artists</li>
            <li>References: one track each for wave, phonk and progressive house, used all 12 weeks</li>
          </ul>
        </Block>
      </div>
    </div>
  )
}
