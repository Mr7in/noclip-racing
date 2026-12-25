import * as React from "react"
import { cn } from "../lib/utils"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs"

type Node = { id: string; col: 0 | 1 | 2; name: string; sub: string; text: string }
const N: Node[] = [
  { id: "scan", col: 0, name: "Laser scan", sub: "1 m", text: "Heights of the ground, bridges, walls and single trees. The only source that knows how wide a ramp really is." },
  { id: "photo", col: 0, name: "Aerial photo", sub: "10 cm a pixel", text: "Painted lines, islands, pontoons, the foot of a traffic light by its shadow. It checks the plan, it does not make it: a photo can have a truck parked on a line." },
  { id: "plan", col: 0, name: "City base map", sub: "carriageways", text: "Where the asphalt ends, drawn by the city's own surveyors." },
  { id: "osm", col: 0, name: "OpenStreetMap", sub: "rules and names", text: "Which way you may drive, where you may turn, what a street and a shop are called." },
  { id: "build", col: 0, name: "Map build", sub: "minutes, by hand", text: "Fixed rules decide which source wins. Hand fixes are tied to a place, so they survive the next build. Out come packed tiles." },
  { id: "robots", col: 0, name: "Robot drivers", sub: "every street", text: "They roll the lanes of every street with the game's own physics and list each step, hole and wall. A finding becomes a cause, then a fix, then a test." },
  { id: "edge", col: 2, name: "Edge network", sub: "static files", text: "The game is ordinary files, kept close to the player. There is no game server to keep running for a single driver." },
  { id: "input", col: 1, name: "Keys, pad, wheel", sub: "", text: "Every input goes through the same curves for steering, throttle and brake before it reaches the car." },
  { id: "physics", col: 1, name: "Physics", sub: "WebAssembly", text: "A rigid body with our own tyres, clutch, gears and differentials. It runs in fixed steps, apart from the picture, so a slow phone gets the same car." },
  { id: "main", col: 1, name: "Main thread", sub: "16.7 ms a frame", text: "The one place a browser lets you draw from. Building the city is cut into small steps that run in the gaps between frames." },
  { id: "workers", col: 1, name: "Workers", sub: "off the frame", text: "Collision data, the 2D map, the horizon, routes and packed photo textures are made here, where nobody waits for them." },
  { id: "gpu", col: 1, name: "Graphics card", sub: "WebGL 2", text: "New shapes and pictures arrive by a budget of bytes a frame. Every shader is compiled before the thing that needs it is shown." },
  { id: "audio", col: 1, name: "Audio thread", sub: "engine by cylinder", text: "The engine is calculated here, cylinder by cylinder. A slow frame cannot make it stutter." },
  { id: "account", col: 2, name: "Accounts, boards", sub: "", text: "Best times, progress and settings follow you to the next device. A new best time comes with a recording of the drive." },
  { id: "live", col: 2, name: "Live city", sub: "64 a room", text: "A room passes on where cars are, only to players near enough to see them. It runs no physics of its own, and nobody's position is stored." },
]
const FLOWS = {
  build: { tab: "Build the map", text: "Long before you visit. Gigabytes of open data become a few hundred megabytes of tiles.", e: [["scan", "build"], ["photo", "build"], ["plan", "build"], ["osm", "build"], ["build", "robots"], ["robots", "build"], ["build", "edge"]] },
  start: { tab: "Press start", text: "The menu comes first. The streets around the car load behind it.", e: [["edge", "main"], ["edge", "workers"], ["workers", "main"], ["main", "gpu"]] },
  drive: { tab: "Drive", text: "Every frame, at up to 200 km/h, while the next square of the city is being built.", e: [["input", "physics"], ["physics", "main"], ["physics", "audio"], ["edge", "workers"], ["workers", "main"], ["main", "gpu"]] },
  online: { tab: "Meet others", text: "Only when you are signed in. Everything else works without the server.", e: [["main", "live"], ["live", "main"], ["main", "account"], ["account", "main"]] },
} as const
type Flow = keyof typeof FLOWS
const COLS = ["Built once, by us", "In your browser", "On the network"]
const ORDER: Record<number, string[]> = { 0: ["scan", "photo", "plan", "osm", "build", "robots"], 1: ["input", "physics", "audio", "main", "workers", "gpu"], 2: ["edge", "account", "live"] }

export function Architecture() {
  const [flow, setFlow] = React.useState<Flow>("drive")
  const [pick, setPick] = React.useState("main")
  const box = React.useRef<HTMLDivElement>(null)
  const [lines, setLines] = React.useState<{ d: string; k: string }[]>([])
  const [size, setSize] = React.useState([0, 0])
  const edges = FLOWS[flow].e as readonly (readonly [string, string])[], lit = new Set(edges.flat())

  React.useLayoutEffect(() => {
    const el = box.current!
    const draw = () => {
      const B = el.getBoundingClientRect(), at = (id: string) => { const r = el.querySelector(`[data-n="${id}"]`)!.getBoundingClientRect(); return { l: r.left - B.left, t: r.top - B.top, w: r.width, h: r.height } }
      setSize([B.width, B.height])
      setLines(edges.map(([a, b]) => {
        const p = at(a), q = at(b), back = edges.some(([c, d]) => c === b && d === a) ? (a < b ? -7 : 7) : 0
        const same = Math.abs(p.l - q.l) < 8
        if (same) { // one column: a bow at the side when others stand between, else straight down
          const down = q.t > p.t, gap = down ? q.t - p.t - p.h : p.t - q.t - q.h
          if (gap < 40) { const x = p.l + p.w / 2 + back * 2; return { k: a + b, d: down ? `M${x} ${p.t + p.h}V${q.t - 7}` : `M${x} ${p.t}V${q.t + q.h + 7}` } }
          const x = p.l + p.w, y1 = p.t + p.h / 2, y2 = q.t + q.h / 2, o = Math.min(30, B.width - x - 4); return { k: a + b, d: `M${x} ${y1}C${x + o} ${y1} ${x + o} ${y2} ${x + 7} ${y2}` }
        }
        if (Math.abs(p.t - q.t) > 1 && Math.abs(p.l - q.l) < p.w * 0.9) { const x1 = p.l + p.w / 2 + back, x2 = q.l + q.w / 2 + back, dn = q.t > p.t, y1 = dn ? p.t + p.h : p.t, y2 = dn ? q.t - 7 : q.t + q.h + 7; return { k: a + b, d: `M${x1} ${y1}C${x1} ${(y1 + y2) / 2} ${x2} ${(y1 + y2) / 2} ${x2} ${y2}` } }
        const right = q.l > p.l, x1 = right ? p.l + p.w : p.l, x2 = right ? q.l - 7 : q.l + q.w + 7, y1 = p.t + p.h / 2 + back, y2 = q.t + q.h / 2 + back, m = (x1 + x2) / 2
        return { k: a + b, d: `M${x1} ${y1}C${m} ${y1} ${m} ${y2} ${x2} ${y2}` }
      }))
    }
    draw(); const o = new ResizeObserver(draw); o.observe(el); return () => o.disconnect()
  }, [flow])

  const n = N.find((x) => x.id === pick)!
  return (
    <Tabs value={flow} onValueChange={(v) => { setFlow(v as Flow); setPick({ build: "build", start: "edge", drive: "main", online: "live" }[v as Flow]) }} className="gap-0 rounded-lg border bg-card text-foreground">
      <div className="border-b p-4 sm:p-5">
        <TabsList className="grid group-data-[orientation=horizontal]/tabs:h-auto w-full grid-cols-2 gap-1 sm:grid-cols-4">
          {Object.entries(FLOWS).map(([k, f]) => <TabsTrigger key={k} value={k} className="h-10 justify-center rounded-sm text-base font-medium text-muted-foreground data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">{f.tab}</TabsTrigger>)}
        </TabsList>
        {Object.entries(FLOWS).map(([k, f]) => <TabsContent key={k} value={k} className="mt-4 text-base text-muted-foreground">{f.text}</TabsContent>)}
      </div>
      <div ref={box} className="relative grid gap-x-14 gap-y-8 p-4 pr-10 sm:p-6 md:grid-cols-3 lg:gap-x-20">
        <svg className="pointer-events-none absolute inset-0 z-10" width={size[0]} height={size[1]} aria-hidden>
          <defs><marker id="tip" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 10 5 0 10Z" fill="var(--primary)" /></marker></defs>
          {lines.map((l) => <path key={flow + l.k} d={l.d} className="flow" fill="none" stroke="var(--primary)" strokeWidth="2.5" markerEnd="url(#tip)" />)}
        </svg>
        {COLS.map((c, k) => (
          <div key={c} className={cn("flex flex-col gap-4", !ORDER[k].some((id) => lit.has(id)) && "max-md:hidden")}>
            <h4 className="font-head text-xl font-semibold">{c}</h4>
            <div className="flex flex-1 flex-col justify-around gap-5">
              {ORDER[k].map((id) => {
                const x = N.find((q) => q.id === id)!
                return (
                  <button key={id} data-n={id} type="button" aria-pressed={pick === id} onClick={() => setPick(id)}
                    className={cn("w-full rounded-md border bg-background px-3 py-2.5 text-left transition-[opacity,border-color,background-color] outline-none hover:bg-accent focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring", !lit.has(id) && "opacity-55 max-md:hidden", pick === id && "border-primary bg-accent")}>
                    <span className="block text-base leading-tight font-semibold">{x.name}</span>
                    {x.sub && <span className="block text-sm leading-snug text-muted-foreground">{x.sub}</span>}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="min-h-32 border-t p-5 sm:p-6" aria-live="polite"><h4 className="font-head text-2xl leading-tight font-semibold">{n.name}</h4><p className="mt-1.5 max-w-[62ch] text-base leading-relaxed text-[#c9ced6]">{n.text}</p></div>
    </Tabs>
  )
}
