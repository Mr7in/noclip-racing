import * as React from "react"
import { Volume2, VolumeX } from "lucide-react"
import { Button } from "../components/ui/button"
import { Slider } from "../components/ui/slider"
import { Tabs, TabsList, TabsTrigger } from "../components/ui/tabs"

// Where in the 720 degrees of two crank turns each cylinder fires, and how strongly its pulse reaches the one pipe we listen to.
const L: Record<string, { name: string; at: number[]; order: number[]; amp: number[]; text: string }> = {
  i4: { name: "Four in line", at: [0, 180, 360, 540], order: [1, 3, 4, 2], amp: [1, 1, 1, 1], text: "One pulse every half turn, all alike. Plain and buzzy." },
  b4: { name: "Flat four", at: [0, 180, 360, 540], order: [1, 3, 2, 4], amp: [1, 0.45, 1, 0.45], text: "The same rhythm, but the pipes have different lengths, so every second pulse arrives late and weaker. That is the burble." },
  i5: { name: "Five in line", at: [0, 144, 288, 432, 576], order: [1, 2, 4, 5, 3], amp: [1, 0.9, 1, 0.9, 1], text: "Five pulses in two turns. The odd number is what makes it warble." },
  i6: { name: "Six in line", at: [0, 120, 240, 360, 480, 600], order: [1, 5, 3, 6, 2, 4], amp: [1, 1, 1, 1, 1, 1], text: "A pulse every third of a turn. So even that it sounds like a tone." },
  v8: { name: "Cross-plane V8", at: [0, 90, 180, 270, 360, 450, 540, 630], order: [1, 8, 4, 3, 6, 5, 7, 2], amp: [1, 0.35, 0.4, 1, 0.35, 1, 1, 0.4], text: "Even in total, uneven in each bank. One pipe hears two pulses close together, then a gap." },
}
const R = 118, C = 150
const pos = (deg: number, r: number) => { const a = ((deg / 720) * 360 - 90) * (Math.PI / 180); return [C + Math.cos(a) * r, C + Math.sin(a) * r].map((v) => +v.toFixed(2)) }

export function Firing() {
  const [k, setK] = React.useState("b4")
  const [rpm, setRpm] = React.useState(900)
  const [on, setOn] = React.useState(false)
  const needle = React.useRef<SVGGElement>(null), deg = React.useRef(0), rate = React.useRef(rpm)
  const ac = React.useRef<{ c: AudioContext; s: AudioBufferSourceNode; g: GainNode } | null>(null)
  const e = L[k]; rate.current = rpm

  React.useEffect(() => { // the needle turns slowly enough to follow: a fortieth of the real speed
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let id = 0, t = performance.now()
    const f = (n: number) => { deg.current = (deg.current + ((n - t) / 1000) * (rate.current / 60) * 360 / 20) % 720; t = n; needle.current?.setAttribute("transform", `rotate(${deg.current / 2} ${C} ${C})`); id = requestAnimationFrame(f) }
    id = requestAnimationFrame(f); return () => cancelAnimationFrame(id)
  }, [])

  const stop = () => { const a = ac.current; if (a) { a.s.stop(); a.c.close(); ac.current = null } }
  React.useEffect(() => { // one engine cycle at 1000 rpm as a loop; the revs are its playing speed
    if (!on) return stop()
    const c = new AudioContext(), n = Math.round(c.sampleRate * 0.12), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0)
    e.at.forEach((a, i) => { const s = Math.floor((a / 720) * n) + (e.amp[i] < 0.6 ? Math.round(c.sampleRate * 0.0035) : 0); for (let j = 0; j < n; j++) { const t = j / c.sampleRate, v = e.amp[i] * (Math.exp(-t * 190) * Math.sin(2 * Math.PI * 92 * t) + 0.35 * Math.exp(-t * 420) * (Math.random() * 2 - 1)); d[(s + j) % n] += v } })
    const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); s.buffer = b; s.loop = true; s.playbackRate.value = rate.current / 1000; f.type = "lowpass"; f.frequency.value = 1400; g.gain.value = 0.28
    s.connect(f).connect(g).connect(c.destination); s.start(); ac.current = { c, s, g }
    return stop
  }, [on, k])
  React.useEffect(() => { ac.current?.s.playbackRate.setTargetAtTime(rpm / 1000, ac.current.c.currentTime, 0.08) }, [rpm])

  return (
    <div className="rounded-lg border bg-card text-foreground">
      <Tabs value={k} onValueChange={setK} className="border-b p-4 sm:p-5"><TabsList className="grid group-data-[orientation=horizontal]/tabs:h-auto w-full grid-cols-2 gap-1 sm:grid-cols-5">{Object.entries(L).map(([id, x]) => <TabsTrigger key={id} value={id} className="h-10 rounded-sm text-base font-medium text-muted-foreground data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">{x.name}</TabsTrigger>)}</TabsList></Tabs>
      <div className="grid items-center gap-6 p-5 sm:grid-cols-[17rem_1fr] sm:p-6">
        <svg viewBox="0 0 300 300" className="mx-auto w-full max-w-68" role="img" aria-label={`${e.name}: fires at ${e.at.join(", ")} degrees`}>
          <circle cx={C} cy={C} r={R} fill="none" stroke="var(--border)" strokeWidth="16" />
          {e.at.map((a, i) => { const [x, y] = pos(a, R), r = 11 + e.amp[i] * 11; return <g key={i}><circle cx={x} cy={y} r={r} fill="var(--primary)" opacity={0.35 + e.amp[i] * 0.65} /><text x={x} y={y + 6} textAnchor="middle" fontSize="17" fontWeight="600" fill="#14171c">{e.order[i]}</text></g> })}
          <g ref={needle}><path d={`M${C} ${C}V${C - R + 24}`} stroke="var(--destructive)" strokeWidth="5" /><circle cx={C} cy={C} r="9" fill="var(--destructive)" /></g>
          <text x={C} y={C + 44} textAnchor="middle" fontSize="15" fill="var(--muted-foreground)">two crank turns</text>
        </svg>
        <div className="flex flex-col gap-5">
          <p className="text-base leading-relaxed text-[#c9ced6]">{e.text}</p>
          <div><div className="mb-2 flex items-baseline justify-between"><span className="text-base text-muted-foreground">Revs</span><span className="font-head text-2xl font-semibold tabular-nums">{rpm.toLocaleString("en-GB")} rpm</span></div><Slider min={700} max={7000} step={50} value={[rpm]} onValueChange={([v]) => setRpm(v)} aria-label="Engine speed" className="py-2" /></div>
          <Button size="lg" className="h-11 w-fit text-base" onClick={() => setOn(!on)}>{on ? <VolumeX /> : <Volume2 />}{on ? "Stop" : "Hear the pulses"}</Button>
        </div>
      </div>
    </div>
  )
}
