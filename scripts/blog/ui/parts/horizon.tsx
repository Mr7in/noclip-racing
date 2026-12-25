import * as React from "react"
import { Slider } from "../components/ui/slider"

const EARTH = 6371000
const PRE: [string, number][] = [["In the car", 1.2], ["Roof of a van", 2.5], ["Drone, low", 30], ["Drone, high", 120]]
/** How far the sea reaches before the earth bends away: the reason the sky has to know its own height. */
export function Horizon() {
  const [s, setS] = React.useState(30) // 0..100, height grows with the square
  const h = Math.max(1.2, (s / 100) ** 2 * 130), km = Math.sqrt(2 * EARTH * h) / 1000, dip = (Math.sqrt((2 * h) / EARTH) * 180) / Math.PI
  const eye = 250 - 28 - (s / 100) * 150, X = (d: number) => 60 + (d / 60) * 860, Y = (d: number) => 250 + ((d / 60) ** 2) * 74
  return (
    <div className="rounded-lg border bg-card text-foreground">
      <svg viewBox="0 0 960 340" className="hz block w-full" role="img" aria-label={`From ${h.toFixed(0)} metres the horizon is ${km.toFixed(1)} kilometres away`}>
        <path d={`M0 250${Array.from({ length: 31 }, (_, i) => `L${X(i * 2)} ${Y(i * 2).toFixed(1)}`).join("")}L960 340H0Z`} fill="#23415c" />
        <path d={`M${X(4)} 340V${Y(4)}${[4, 6, 8].map((d) => `L${X(d)} ${Y(d)}`).join("")}V340Z`} fill="#46603f" />
        {[[4.6, 26], [5.4, 40], [6.3, 22], [7.2, 34]].map(([d, t]) => <path key={d} d={`M${X(d)} ${Y(d)}v${-t}h9v${t}Z`} fill="#8fa38a" />)}
        <path d={`M60 ${eye}L${X(km)} ${Y(km)}`} stroke="var(--primary)" strokeWidth="2.5" strokeDasharray="6 7" />
        <path d={`M60 ${eye}L${X(6.3)} ${eye - 14}`} stroke="#fff" strokeOpacity=".45" strokeWidth="2" strokeDasharray="2 7" />
        <circle cx="60" cy={eye} r="9" fill="var(--primary)" /><path d={`M60 ${eye + 9}V250`} stroke="var(--primary)" strokeWidth="2" />
        <circle cx={X(km)} cy={Y(km)} r="7" fill="var(--destructive)" /><text x={X(km) + 14} y={Y(km) - 12} fontSize="22" fontWeight="600" fill="#fff" textAnchor={km > 34 ? "end" : "start"} dx={km > 34 ? -28 : 0}>horizon, {km.toFixed(1)} km</text>
        {[10, 20, 30, 40, 50, 60].map((d) => <text key={d} x={X(d)} y="332" fontSize="17" fill="#c9ced6" textAnchor="middle">{d} km</text>)}
      </svg>
      <div className="grid gap-5 border-t p-5 sm:grid-cols-[1fr_auto] sm:items-center sm:p-6">
        <div><div className="mb-2 flex items-baseline justify-between gap-4"><span className="text-base text-muted-foreground">Camera height</span><span className="font-head text-2xl font-semibold tabular-nums">{h < 10 ? h.toFixed(1) : h.toFixed(0)} m</span></div><Slider value={[s]} min={0} max={100} step={1} onValueChange={([v]) => setS(v)} aria-label="Camera height" className="py-2" />
          <div className="mt-3 flex flex-wrap gap-2">{PRE.map(([n, m]) => <button key={n} type="button" className="rounded-md border px-3 py-1.5 text-base hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring" onClick={() => setS(Math.sqrt(m / 130) * 100)}>{n}</button>)}</div></div>
        <dl className="m-0 flex gap-8 sm:flex-col sm:gap-3"><div><dd className="m-0 font-head text-3xl leading-none font-semibold tabular-nums">{km.toFixed(1)} km</dd><dt className="text-sm text-muted-foreground">to the horizon</dt></div><div><dd className="m-0 font-head text-3xl leading-none font-semibold tabular-nums">{dip.toFixed(2)}°</dd><dt className="text-sm text-muted-foreground">below eye level</dt></div></dl>
      </div>
    </div>
  )
}
