import * as React from "react"
import { Tabs, TabsList, TabsTrigger } from "../components/ui/tabs"

type Set = { tab: string; rows: [string, number, string?][] }
/** Measured numbers as bars: one tab a state, the same scale in all, so the change is what moves. */
export function Bars({ sets, unit, line, note }: { sets: Set[]; unit: string; line?: [number, string]; note?: string }) {
  const [i, setI] = React.useState(0), max = Math.max(...sets.flatMap((s) => s.rows.map((r) => r[1])))
  return (
    <div className="rounded-lg border bg-card text-foreground">
      {sets.length > 1 && <Tabs value={String(i)} onValueChange={(v) => setI(+v)} className="border-b p-4 sm:p-5"><TabsList className="group-data-[orientation=horizontal]/tabs:h-auto w-full gap-1 max-sm:grid max-sm:grid-cols-1 sm:w-fit">{sets.map((s, n) => <TabsTrigger key={n} value={String(n)} className="h-10 rounded-sm px-5 text-base font-medium text-muted-foreground data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">{s.tab}</TabsTrigger>)}</TabsList></Tabs>}
      <div className="flex flex-col gap-4 p-5 sm:p-6">
        {sets[i].rows.map(([n, v, w]) => (
          <div key={n}>
            <div className="mb-1.5 flex items-baseline justify-between gap-4 text-base"><span>{n}</span><span className="shrink-0 font-head text-xl font-semibold tabular-nums">{w ?? v.toLocaleString("en-GB")} {unit}</span></div>
            <div className="relative h-4 bg-background"><div className="h-full bg-primary transition-[width] duration-700 ease-out motion-reduce:transition-none" style={{ width: `max(2px, ${(v / max) * 100}%)` }} />{line && <div className="absolute inset-y-[-4px] w-0.5 bg-destructive" style={{ left: (line[0] / max) * 100 + "%" }} />}</div>
          </div>
        ))}
        {(line || note) && <p className="text-base text-muted-foreground">{line && <><span className="mr-2 inline-block h-4 w-0.5 translate-y-0.5 bg-destructive" />{line[1]}. </>}{note}</p>}
      </div>
    </div>
  )
}
