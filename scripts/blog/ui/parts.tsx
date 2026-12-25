import { History } from "./parts/history"
import { Architecture } from "./parts/architecture"
import { Firing } from "./parts/firing"
import { Horizon } from "./parts/horizon"
import { Bars } from "./parts/bars"
import { Loop } from "./parts/loop"
import { Playground } from "./parts/playground"
import { Growth } from "./parts/growth"

export const parts = { History, Architecture, Firing, Horizon, Bars, Loop, Playground, Growth }
export type Name = keyof typeof parts
