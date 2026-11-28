import { ArtistSheetView } from "@/components/genres/artist-sheet"
import { PageHeader } from "@/components/page"
import { ARTISTS } from "@/data/artists"

export function ArtistsPage() {
  return (
    <div className="space-y-8">
      <PageHeader title="Artist techniques">
        How artists in your genres say they work, from interviews and articles (each point is cited), with an exercise in Live for each habit and tracks to listen to. Where an artist has said little on the record, the sheet says so.
      </PageHeader>
      <nav aria-label="Artists">
        <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
          {ARTISTS.map((a) => <li key={a.id}><a href={`#artist-${a.id}`} className="underline underline-offset-2">{a.name}</a></li>)}
        </ul>
      </nav>
      <div className="space-y-10">
        {ARTISTS.map((a) => <ArtistSheetView key={a.id} a={a} showGenres />)}
      </div>
    </div>
  )
}
