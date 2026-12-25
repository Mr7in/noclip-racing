import * as React from "react"
import { Pause, Play } from "lucide-react"
import data from "../history.json"
import { cn } from "../lib/utils"
import { Button } from "../components/ui/button"
import { Slider } from "../components/ui/slider"
import { ToggleGroup, ToggleGroupItem } from "../components/ui/toggle-group"
import { CityMap } from "./map"

export const KINDS: Record<string, [string, string]> = {
  map: ["Map", "#8fbf6a"], play: ["Things to do", "#f5b041"], drive: ["Driving", "#e8745f"], cars: ["Cars", "#6fb7e8"],
  look: ["Look", "#d9c9a3"], sound: ["Sound", "#c79be0"], engine: ["Engine", "#5fc7b8"], online: ["Online", "#8ea3f0"], test: ["Tests", "#c7ced8"],
}
const days = data.days as [string, number][], last = days.length - 1
const top = Math.max(...days.map((d) => d[1]))
const nice = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" })
const upTo = (l: (string | number)[][], d: string) => l.filter((r) => (r[0] as string) <= d).at(-1)![1] as number

export function History() {
  const [i, setI] = React.useState(last)
  const [run, setRun] = React.useState(false)
  const [only, setOnly] = React.useState<string>("")
  const day = days[i][0]
  React.useEffect(() => {
    if (!run) return
    const t = setInterval(() => setI((n) => { if (n >= last) { setRun(false); return n } return n + 1 }), 900)
    return () => clearInterval(t)
  }, [run])
  const go = (n: number) => { setRun(false); setI(Math.max(0, Math.min(last, n))) }
  const km2 = data.areas.filter((a) => a.from <= day).at(-1)!
  const commits = days.slice(0, i + 1).reduce((s, d) => s + d[1], 0)
  // a chosen kind looks back over all days until this one; else the day itself
  const list = only ? data.events.filter((e) => e[1] === only && e[0] <= day).reverse() : data.events.filter((e) => e[0] === day)
  return (
    <div className="overflow-hidden rounded-lg border bg-card text-foreground">
      <div className="grid lg:grid-cols-[1.35fr_1fr]">
        <div className="relative bg-[#090b10]"><CityMap day={day} /></div>
        <div className="flex min-h-[27rem] flex-col gap-4 p-5 sm:p-6 lg:min-h-0">
          <div className="flex items-baseline justify-between gap-4">
            <h3 className="font-head text-4xl leading-none font-bold" aria-live="polite">{nice(day)}</h3>
            <span className="text-base text-muted-foreground">day {i + 1}</span>
          </div>
          <dl className="m-0 grid grid-cols-3 gap-3 border-y py-3">
            {([[km2.km2.toLocaleString("en-GB"), "km² to drive"], [upTo(data.cars, day), "cars"], [commits, "changes"]] as const).map(([n, l]) => (
              <div key={l}><dd className="m-0 font-head text-3xl leading-none font-semibold tabular-nums">{n}</dd><dt className="mt-1 text-sm text-muted-foreground">{l}</dt></div>
            ))}
          </dl>
          <ul className="flex max-h-72 flex-col gap-3 overflow-y-auto pr-2 lg:max-h-none lg:h-0 lg:flex-1" tabIndex={0} aria-label="What happened">
            {list.map((e, n) => (
              <li key={e[0] + n} className="grid grid-cols-[.6rem_1fr] items-baseline gap-3 text-base leading-snug">
                <span className="size-2.5 rounded-full" style={{ background: KINDS[e[1]][1] }} aria-hidden />
                <span>{only ? <span className="text-muted-foreground">{nice(e[0])}. </span> : <span className="sr-only">{KINDS[e[1]][0]}: </span>}{e[2]}</span>
              </li>
            ))}
            {!list.length && <li className="text-muted-foreground">Nothing of this kind yet.</li>}
          </ul>
        </div>
      </div>
      <div className="border-t p-5 sm:p-6">
        <div className="grid grid-cols-[auto_1fr] items-end gap-4 sm:gap-6">
          <Button size="icon" className="size-11 rounded-md" aria-label={run ? "Pause" : "Play the month"} onClick={() => { if (!run && i >= last) setI(0); setRun(!run) }}>{run ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}</Button>
          <div>
            <div className="flex h-14 items-end gap-px sm:gap-1" aria-hidden>
              {days.map((d, n) => <div key={d[0]} onClick={() => go(n)} className={cn("flex-1 cursor-pointer transition-colors", n === i ? "bg-primary" : n < i ? "bg-[#7d6335]" : "bg-accent hover:bg-muted-foreground")} style={{ height: Math.max(5, (100 * d[1]) / top) + "%" }} />)}
            </div>
            <Slider className="mt-3 py-2" min={0} max={last} step={1} value={[i]} onValueChange={([n]) => go(n)} aria-label="Day" />
            <div className="mt-1 flex justify-between text-sm text-muted-foreground"><span>27 November</span><span className="hidden sm:inline">bars: changes a day</span><span>25 December</span></div>
          </div>
        </div>
        <ToggleGroup type="single" value={only} onValueChange={setOnly} spacing={2} className="mt-5 flex w-full flex-wrap gap-2" aria-label="Show one kind of change">
          {Object.entries(KINDS).map(([k, [n, c]]) => (
            <ToggleGroupItem key={k} value={k} className="h-9 rounded-md border px-3 text-base font-normal data-[state=on]:bg-accent"><span className="size-2.5 rounded-full" style={{ background: c }} />{n}</ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
    </div>
  )
}
