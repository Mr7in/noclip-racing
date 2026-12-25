import "./ui.css"
import { hydrateRoot } from "react-dom/client"
import { parts, type Name } from "./parts"

for (const el of document.querySelectorAll<HTMLElement>("[data-ui]")) {
  const Part = parts[el.dataset.ui as Name] as React.ComponentType<any>
  if (Part) hydrateRoot(el, <Part {...JSON.parse(el.dataset.props || "{}")} />)
}
