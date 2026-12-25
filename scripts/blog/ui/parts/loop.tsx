import * as React from "react"
import { cn } from "../lib/utils"

const S: [string, string, string][] = [
  ["Find", "A person drives, or a robot does", "Somebody presses a key where the road is broken, or a robot driver lists a step in the asphalt. Both end up as a place on the map."],
  ["Look", "At the real place first", "The agent opens the laser scan, the aerial photo and street photos of that spot. What is really there decides what is wrong."],
  ["Cause", "Not the place, the reason", "One wrong rule in the generator often makes hundreds of faults. The agent looks for that rule before it touches the place."],
  ["Fix", "Small, and with its cost", "Draw calls and triangles are counted before and after. A fix that slows the weakest device does not go in."],
  ["Test", "One that would have caught it", "Every cause leaves a check behind. The old fault is put back once, to see that the check finds it."],
  ["Judge", "Never the builder", "Another AI model, or a person, compares the game with a photo from the same spot."],
  ["Live", "Within minutes", "The change goes out, and the pictures from before and after go with it. Then it starts again."],
]
/** The way one fault goes from a drive to a fix. */
export function Loop() {
  const [i, setI] = React.useState(0), C = 180, R = 132
  const p = (n: number, r = R) => { const a = (n / S.length) * 2 * Math.PI - Math.PI / 2; return [C + Math.cos(a) * r, C + Math.sin(a) * r].map((v) => +v.toFixed(1)) }
  return (
    <div className="grid items-center gap-4 rounded-lg border bg-card p-5 text-foreground sm:p-6 md:grid-cols-[22rem_1fr] md:gap-8">
      <div className="relative mx-auto w-full max-w-88">
        <svg viewBox="0 0 360 360" className="block w-full" aria-hidden><circle cx={C} cy={C} r={R} fill="none" stroke="var(--border)" strokeWidth="3" /><circle cx={C} cy={C} r={R} fill="none" stroke="var(--primary)" strokeWidth="3" className="flow" /></svg>
        {S.map((s, n) => { const [x, y] = p(n); return <button key={s[0]} type="button" aria-pressed={n === i} onClick={() => setI(n)} style={{ left: (x / 360) * 100 + "%", top: (y / 360) * 100 + "%" }} className={cn("absolute h-11 w-19 -translate-x-1/2 -translate-y-1/2 rounded-md border bg-background text-center text-base font-semibold hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring", n === i && "border-primary bg-primary text-primary-foreground hover:bg-primary")}>{s[0]}</button> })}
      </div>
      <div className="min-h-44" aria-live="polite"><h4 className="font-head text-3xl leading-tight font-semibold">{S[i][1]}</h4><p className="mt-2 text-base leading-relaxed text-[#c9ced6]">{S[i][2]}</p><button type="button" className="mt-4 rounded-md border px-4 py-2 text-base hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring" onClick={() => setI((i + 1) % S.length)}>Next: {S[(i + 1) % S.length][0].toLowerCase()}</button></div>
    </div>
  )
}
