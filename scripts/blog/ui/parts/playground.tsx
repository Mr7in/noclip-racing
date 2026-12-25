import * as React from "react"
import { Badge } from "../components/ui/badge"
import { ToggleGroup, ToggleGroupItem } from "../components/ui/toggle-group"

type Item = { n: string; k: "race" | "skill" | "work" | "find" | "together"; d: string; t: string; img?: string }
const KIND = { race: "Against the clock", skill: "Car control", work: "Jobs", find: "Exploring", together: "With others" }
const I: Item[] = [
  { n: "Circuits", k: "race", d: "28 November", img: "tabasalu", t: "Laps on closed tracks and on real streets, always in the direction traffic really runs. Kerbs, marshal posts and a ghost to chase." },
  { n: "Sprints", k: "race", d: "28 November", t: "From one point to another. The longest runs 22 km, from the city's edge to Paldiski." },
  { n: "Drift areas", k: "skill", d: "6 December", t: "Four minutes in a car park. Points come from angle times speed, more for linking slides, none for a spin." },
  { n: "Ski jump", k: "skill", d: "9 December", img: "ski", t: "The real K50 hill in Nõmme, measured from the laser scan. Distance counts along the slope, as it does for skiers." },
  { n: "Stunt park", k: "skill", d: "9 December", t: "Thirteen jumps in the Harku limestone quarry, among working machines." },
  { n: "Gymkhana", k: "skill", d: "13 December", t: "One timed run through gates, slaloms and donuts, ending in a stop box. Courses at the airport, on a ferry's car deck, in a bus depot and on a roof." },
  { n: "Polt", k: "work", d: "13 December", t: "A courier firm that does not exist. Pick up food, keep the bag level, collect stars. The customer always has an opinion." },
  { n: "Map patrol", k: "together", d: "14 December", t: "See a fault in the map, press a key. When it is fixed, whoever saw it first gets the points." },
  { n: "Live city", k: "together", d: "14 December", img: "street", t: "Other drivers in the same city, up to 64 in a room." },
  { n: "Car wash", k: "work", d: "18 December", t: "Cars get dirty by where you drive. The self-service wash is a game against the clock: foam, pressure, wax." },
  { n: "Car football", k: "together", d: "19 December", img: "arena", t: "A ball a little larger than the car, in the real stadium. Alone for two minutes, or in teams in the live city." },
  { n: "TV tower climb", k: "race", d: "20 December", img: "tower", t: "A spiral ramp around the tower, up to the terrace at 175 metres. The clock runs the whole way up." },
  { n: "200 achievements", k: "find", d: "20 December", t: "Bronze, silver and gold, most of them for things nobody should be proud of." },
  { n: "Drag race", k: "race", d: "22 December", t: "201 metres in a shopping centre's car park. Changing gear by hand at the right moment is the whole game." },
  { n: "Drone", k: "find", d: "23 December", t: "Take off from the roof of the car, photograph a landmark, or let it follow you while you drive." },
  { n: "Viewpoints", k: "find", d: "28 November", img: "falls", t: "Places worth stopping at, each with a short flight around it. The waterfall at Keila-Joa is one." },
]
export function Playground() {
  const [k, setK] = React.useState("")
  const L = I.filter((x) => !k || x.k === k).sort((a, b) => +!!b.img - +!!a.img)
  return (
    <div className="text-foreground">
      <ToggleGroup type="single" value={k} onValueChange={setK} spacing={2} className="mb-5 flex w-full flex-wrap gap-2" aria-label="Show one kind">{Object.entries(KIND).map(([id, n]) => <ToggleGroupItem key={id} value={id} className="h-10 rounded-md border px-4 text-base font-normal data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">{n}</ToggleGroupItem>)}</ToggleGroup>
      <ul className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-6">
        {L.map((x) => (
          <li key={x.n} className={x.img ? "sm:col-span-2 lg:col-span-3" : "border-t pt-4 lg:col-span-2"}>
            {x.img && <img src={`/blog/img/${x.img}.webp`} width="1280" height="720" alt="" loading="lazy" className="mb-3 h-auto w-full" />}
            <div className="flex items-baseline justify-between gap-3"><h4 className="font-head text-2xl leading-tight font-semibold">{x.n}</h4><span className="shrink-0 text-sm text-muted-foreground">{x.d}</span></div>
            <p className="mt-1.5 text-base leading-relaxed text-[#c9ced6]">{x.t}</p>{x.img && <Badge variant="outline" className="mt-3 text-sm font-normal text-muted-foreground">{KIND[x.k]}</Badge>}
          </li>
        ))}
      </ul>
    </div>
  )
}
