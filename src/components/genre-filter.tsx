import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select"
import { FAMILIES, MY_FAMILIES, type Family, type GenreSel } from "@/data/patterns"

/**
 * One genre filter for every library: your genres first, then everything, then
 * each genre that has something to show, with a count.
 */
export function GenreFilter({ value, onChange, has, id }: { value: GenreSel; onChange: (v: GenreSel) => void; has: (f: Family) => number; id: string }) {
  const genres = FAMILIES.filter(([f]) => f !== "all" && has(f as Family) > 0) as unknown as [Family, string][]
  const mine = genres.filter(([f]) => MY_FAMILIES.includes(f)), rest = genres.filter(([f]) => !MY_FAMILIES.includes(f))
  const total = genres.reduce((a, [f]) => a + has(f), 0), mineN = mine.reduce((a, [f]) => a + has(f), 0)
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">Genre</label>
      <Select value={value} onValueChange={(v) => onChange(v as GenreSel)}>
        <SelectTrigger id={id} size="sm" className="w-60"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="mine">Your genres ({mineN})</SelectItem>
          <SelectItem value="all">All genres ({total})</SelectItem>
          <SelectSeparator />
          <SelectGroup><SelectLabel>Your genres</SelectLabel>{mine.map(([f, l]) => <SelectItem key={f} value={f}>{l} ({has(f)})</SelectItem>)}</SelectGroup>
          <SelectGroup><SelectLabel>More genres</SelectLabel>{rest.map(([f, l]) => <SelectItem key={f} value={f}>{l} ({has(f)})</SelectItem>)}</SelectGroup>
        </SelectContent>
      </Select>
    </div>
  )
}
