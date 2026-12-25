import * as React from "react"
import data from "../history.json"

const days = data.days.map((d) => d[0] as string), nice = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" })
/** Cars in the garage, a step a day. */
export function Growth() {
  const at = (d: string) => (data.cars as [string, number][]).filter((c) => c[0] <= d).at(-1)![1]
  const [i, setI] = React.useState(days.length - 1), top = at(days[days.length - 1])
  return (
    <div className="rounded-lg border bg-card p-5 text-foreground sm:p-6">
      <div className="flex items-baseline justify-between gap-4" aria-live="polite"><span className="text-base text-muted-foreground">{nice(days[i])}</span><span className="font-head text-4xl leading-none font-bold tabular-nums">{at(days[i])} cars</span></div>
      <div className="mt-5 flex h-44 items-end gap-0.5 sm:gap-1">
        {days.map((d, n) => <button key={d} type="button" aria-label={`${nice(d)}: ${at(d)} cars`} onMouseEnter={() => setI(n)} onFocus={() => setI(n)} onClick={() => setI(n)} className="group flex h-full flex-1 items-end focus-visible:outline-2 focus-visible:outline-ring"><span className="block w-full transition-colors group-hover:bg-primary" style={{ height: (at(d) / top) * 100 + "%", background: n === i ? "var(--primary)" : "#7d6335" }} /></button>)}
      </div>
      <div className="mt-2 flex justify-between text-sm text-muted-foreground"><span>27 November</span><span>25 December</span></div>
    </div>
  )
}
