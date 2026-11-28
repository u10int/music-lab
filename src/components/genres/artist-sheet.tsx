import { ExternalLink } from "lucide-react"
import { Link } from "react-router"
import { refUrl } from "@/data/genre-guide"
import type { ArtistSheet } from "@/data/artists"
import { FAMILIES } from "@/data/patterns"

const famName = (f: string) => FAMILIES.find(([x]) => x === f)?.[1] ?? f

/** One artist: what they've said about how they work (cited), exercises for Live, and what to hear. */
export function ArtistSheetView({ a, showGenres = false }: { a: ArtistSheet; showGenres?: boolean }) {
  return (
    <article id={`artist-${a.id}`} aria-labelledby={`artist-${a.id}-h`} className="scroll-mt-24 space-y-5 border-t pt-6">
      <header className="space-y-1.5">
        <h2 id={`artist-${a.id}-h`} className="text-heading font-medium">{a.name}</h2>
        <p className="max-w-3xl text-pretty">{a.who}</p>
        {showGenres && (
          <p className="text-muted-foreground text-sm">
            {a.genres.map((g, i) => <span key={g}>{i > 0 && " · "}<Link className="underline underline-offset-2" to={`/genres/${g}`}>{famName(g)}</Link></span>)}
          </p>
        )}
      </header>

      <div className="grid gap-x-10 gap-y-6 lg:grid-cols-2">
        <section className="space-y-2">
          <h3 className="font-semibold">What they’ve said</h3>
          <ul className="list-disc space-y-2 pl-5 text-sm">
            {a.said.map((s) => (
              <li key={s.text} className="text-pretty">
                {s.text}
                {s.src.length > 0 && <span className="text-muted-foreground"> {[...s.src].sort((x, y) => x - y).map((i) => <sup key={i}><a href={`#artist-${a.id}-src-${i}`} aria-label={`Source ${i + 1}`} className="hover:underline">[{i + 1}]</a></sup>)}</span>}
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-2">
          <h3 className="font-semibold">Try it in Live</h3>
          <ol className="list-decimal space-y-2 pl-5 text-sm">
            {a.tryIt.map((t) => (
              <li key={t.text} className="text-pretty">
                {t.text}{t.link && <> <Link to={t.link.to} className="whitespace-nowrap underline underline-offset-2">{t.link.label}</Link></>}
              </li>
            ))}
          </ol>
          <p className="text-muted-foreground text-xs">Exercises written for this app to practise the habits on the left, not a description of their setup.</p>
        </section>
      </div>

      <div className="grid gap-x-10 gap-y-6 lg:grid-cols-2">
        <section className="space-y-2">
          <h3 className="font-semibold">Listen for</h3>
          <ul className="space-y-1.5 text-sm">
            {a.listen.map((l) => (
              <li key={l.why}>
                {l.track ? (
                  <a href={refUrl({ artist: a.name, track: l.track, why: l.why })} target="_blank" rel="noreferrer" className="font-medium hover:underline">
                    “{l.track}”{l.year ? <span className="text-muted-foreground font-normal tabular-nums"> ({l.year})</span> : null}
                    <ExternalLink className="ml-1 inline size-3.5 align-baseline" aria-hidden="true" /><span className="sr-only"> (search on YouTube, opens in a new tab)</span>
                  </a>
                ) : null}
                <span className={l.track ? "text-muted-foreground" : ""}>{l.track ? " · " : ""}{l.why}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="space-y-2">
          <h3 className="font-semibold">Sources</h3>
          <ol className="space-y-1 text-sm">
            {a.sources.map((s, i) => (
              <li key={s.url} id={`artist-${a.id}-src-${i}`} className="scroll-mt-24">
                <span className="text-muted-foreground tabular-nums">[{i + 1}] </span>
                <a href={s.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">{s.title}</a>
                <span className="text-muted-foreground">, {s.publisher}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </article>
  )
}
