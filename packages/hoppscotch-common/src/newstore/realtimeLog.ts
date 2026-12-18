import type {
  HoppRealtimeLog,
  HoppRealtimeLogLine,
} from "~/helpers/types/HoppRealtimeLog"
import { normalizeRealtimeLogLimit, settingsStore } from "./settings"

export function appendRealtimeLog(
  log: HoppRealtimeLog,
  line: HoppRealtimeLogLine
): HoppRealtimeLog {
  const limit = normalizeRealtimeLogLimit(
    settingsStore.value.REALTIME_LOG_LIMIT
  )
  // A lower limit may evict several entries on the next message.
  const next = log.slice(Math.max(0, log.length + 1 - limit))
  next.push(line)
  return next
}
