import { firstValueFrom } from "rxjs"
import { afterEach, describe, expect, it, vi } from "vitest"
import { SETTINGS_SCHEMA } from "~/services/persistence/validation-schemas"
import { applySetting, getDefaultSettings } from "../settings"
import { addWSLogLine, setWSLog, WSLog$ } from "../WebSocketSession"
import { addSSELogLine, setSSELog, SSELog$ } from "../SSESession"
import { addSIOLogLine, setSIOLog, SIOLog$ } from "../SocketIOSession"
import {
  addMQTTCurrentTabLogLine,
  addMQTTLogLine,
  MQTTLog$,
  MQTTTabs$,
  setMQTTLog,
  setMQTTTabs,
} from "../MQTTSession"

vi.mock("~/platform", () => ({ platform: {} }))

const line = (n: number) => ({ payload: String(n), source: "server", ts: n })

describe("realtime log retention", () => {
  afterEach(() => {
    applySetting("REALTIME_LOG_LIMIT", getDefaultSettings().REALTIME_LOG_LIMIT)
  })

  it("restores the saved limit and defaults older or invalid settings", () => {
    const settings = getDefaultSettings()
    const readLimit = (limit: unknown) =>
      SETTINGS_SCHEMA.parse({ ...settings, REALTIME_LOG_LIMIT: limit })
        .REALTIME_LOG_LIMIT

    expect(readLimit(500)).toBe(500)
    expect(readLimit(undefined)).toBe(1000)
    expect(readLimit(-1)).toBe(1000)
  })

  it.each([
    { name: "WebSocket", log: WSLog$, set: setWSLog, add: addWSLogLine },
    { name: "SSE", log: SSELog$, set: setSSELog, add: addSSELogLine },
    { name: "Socket.IO", log: SIOLog$, set: setSIOLog, add: addSIOLogLine },
    { name: "MQTT", log: MQTTLog$, set: setMQTTLog, add: addMQTTLogLine },
  ])(
    "keeps the newest $name entries when the limit changes",
    async ({ log, set, add }) => {
      const entries = Array.from({ length: 101 }, (_, i) => line(i))
      set(entries)
      applySetting("REALTIME_LOG_LIMIT", 100)
      add(line(101))
      const retained = await firstValueFrom(log)
      expect(retained).toHaveLength(100)
      expect(retained).toEqual([...entries.slice(2), line(101)])
      add(line(102))
      expect(await firstValueFrom(log)).toEqual([
        ...retained.slice(1),
        line(102),
      ])
      set([])
      add(line(103))
      expect(await firstValueFrom(log)).toEqual([line(103)])
      set([])
    }
  )

  it("bounds each MQTT topic independently", async () => {
    const original = await firstValueFrom(MQTTTabs$)
    const topic = {
      id: "a",
      name: "a",
      color: "red",
      removable: true,
      logs: [],
    }
    setMQTTTabs([topic, { ...topic, id: "b", name: "b" }])
    try {
      applySetting("REALTIME_LOG_LIMIT", 100)
      addMQTTCurrentTabLogLine("b", line(0))
      for (let i = 0; i <= 100; i++) addMQTTCurrentTabLogLine("a", line(i))
      const [a, b] = await firstValueFrom(MQTTTabs$)
      expect(a.logs).toHaveLength(100)
      expect(a.logs[0]).toEqual(line(1))
      expect(b.logs).toEqual([line(0)])
    } finally {
      setMQTTTabs(original)
    }
  })
})
