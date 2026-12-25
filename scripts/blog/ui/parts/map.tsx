import data from "../history.json"

const TOWNS: [string, number, number, ("start" | "end" | "middle")?][] = [
  ["Tallinn", 842, 330], ["Viimsi", 960, 205], ["Maardu", 1150, 262], ["Jüri", 1010, 545], ["Laagri", 700, 480, "end"], ["Keila", 490, 640], ["Paldiski", 62, 520, "start"], ["Laitse", 400, 960], ["Vasalemma", 300, 790, "end"],
]
const path = (r: number[][]) => "M" + r.map((p) => p.join(" ")).join("L") + "Z"
const km = 20 // one kilometre in the picture

/** The real land around Tallinn; the part you could drive on that day is in colour. */
export function CityMap({ day }: { day: string }) {
  const on = data.areas.filter((a) => a.from <= day), now = on[on.length - 1]
  return (
    <svg viewBox="0 0 1240 1000" className="map block h-auto w-full" role="img" aria-label={`The play area: ${now.km2} square kilometres`}>
      <defs>
        {data.areas.map((a, i) => (
          <clipPath id={"area" + i} key={i}>{a.ring ? <path d={path(a.ring)} /> : <circle cx={840} cy={340} r={11 * km} />}</clipPath>
        ))}
      </defs>
      <image href="/blog/img/map.webp" width="1240" height="1000" style={{ filter: "grayscale(1) brightness(.32) contrast(1.1)" }} />
      {data.areas.map((a, i) => (
        <g key={i} className="area" style={{ opacity: a === now ? 1 : 0 }}>
          <image href="/blog/img/map.webp" width="1240" height="1000" clipPath={`url(#area${i})`} style={{ filter: "brightness(1.25) saturate(1.15)" }} />
        </g>
      ))}
      {now.ring ? <path d={path(now.ring)} fill="none" stroke="var(--primary)" strokeWidth="4" strokeLinejoin="round" /> : <circle cx={840} cy={340} r={11 * km} fill="none" stroke="var(--primary)" strokeWidth="4" />}
      <g fontSize="30" fontWeight="600" fill="#fff" stroke="#0d1017" strokeWidth="6" paintOrder="stroke" strokeLinejoin="round">
        {TOWNS.map(([n, x, y, a]) => <text key={n} x={x} y={y} textAnchor={a ?? "middle"}>{n}</text>)}
      </g>
      <g transform="translate(1000 950)" stroke="#fff" strokeWidth="4" fill="none"><path d="M0-10V0H200V-10" /><text x="100" y="-14" fontSize="28" fill="#fff" stroke="none" textAnchor="middle">10 km</text></g>
    </svg>
  )
}
