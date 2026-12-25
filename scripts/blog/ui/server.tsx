import { renderToString } from "react-dom/server"
import { parts, type Name } from "./parts"

export const names = Object.keys(parts)
export function draw(name: Name, props: object) {
  const Part = parts[name] as React.ComponentType<any>
  return renderToString(<Part {...props} />)
}
