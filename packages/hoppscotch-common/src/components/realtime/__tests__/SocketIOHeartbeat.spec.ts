import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createApp, h, nextTick, ref } from "vue"
import SocketIOHeartbeat from "../SocketIOHeartbeat.vue"

vi.mock("@composables/i18n", () => ({ useI18n: () => (key: string) => key }))

function mountHeartbeat() {
  const connected = ref(true)
  const heartbeat = vi.fn()
  const root = document.createElement("div")
  const app = createApp(() =>
    h(SocketIOHeartbeat, {
      isConnected: connected.value,
      onHeartbeat: heartbeat,
    })
  )
  app.component("HoppButtonPrimary", { render: () => h("button") })
  app.mount(root)

  const button = root.querySelector("button")!
  const interval = root.querySelector("input")!
  const payload = root.querySelector("textarea")!
  return { root, app, connected, heartbeat, button, interval, payload }
}

describe("Socket.IO heartbeat", () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("waits a full interval, sends the payload repeatedly and stops on demand", async () => {
    const { app, heartbeat, button, interval, payload } = mountHeartbeat()
    vi.advanceTimersByTime(60000)
    expect(heartbeat).not.toHaveBeenCalled()

    interval.value = "2"
    interval.dispatchEvent(new Event("input"))
    payload.value = '{"status":"alive"}'
    payload.dispatchEvent(new Event("input"))
    await nextTick()
    button.click()
    await nextTick()
    vi.advanceTimersByTime(1999)
    expect(heartbeat).not.toHaveBeenCalled()
    vi.advanceTimersByTime(2001)
    expect(heartbeat.mock.calls).toEqual([[payload.value], [payload.value]])

    button.click()
    vi.advanceTimersByTime(4000)
    expect(heartbeat).toHaveBeenCalledTimes(2)
    app.unmount()
  })

  it("requires a fresh start after disconnect and cleans up on unmount", async () => {
    const { app, connected, heartbeat, button } = mountHeartbeat()
    button.click()
    connected.value = false
    await nextTick()
    expect(button.disabled).toBe(true)
    vi.advanceTimersByTime(60000)

    connected.value = true
    await nextTick()
    vi.advanceTimersByTime(60000)
    expect(heartbeat).not.toHaveBeenCalled()
    button.click()
    vi.advanceTimersByTime(30000)
    expect(heartbeat).toHaveBeenCalledTimes(1)
    app.unmount()
    expect(vi.getTimerCount()).toBe(0)
  })

  it.each(["", "0", "-1", "1.5", "2147484"])(
    "prevents starting with interval %j",
    async (value) => {
      const { root, app, interval, button } = mountHeartbeat()
      interval.value = value
      interval.dispatchEvent(new Event("input"))
      await nextTick()
      expect(root.querySelectorAll('[role="alert"]')).toHaveLength(1)
      expect(interval.getAttribute("aria-invalid")).toBe("true")
      expect(button.disabled).toBe(true)
      app.unmount()
    }
  )
})
