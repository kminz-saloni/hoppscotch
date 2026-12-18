import { afterEach, describe, expect, it, vi } from "vitest"
import { SIOConnection, SOCKET_CLIENTS } from "../realtime/SIOConnection"

vi.mock("~/platform", () => ({ platform: {} }))

const url = "https://example.com"
const path = "/custom"

function setup(clientVersion: keyof typeof SOCKET_CLIENTS = "v4") {
  const connection = new SIOConnection()
  const connect = vi
    .spyOn(SOCKET_CLIENTS[clientVersion].prototype, "connect")
    .mockImplementation(() => {})
  const event = vi.fn()
  connection.event$.subscribe(event)
  return { connection, connect, event, options: { url, path, clientVersion } }
}

describe("Socket.IO authentication", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it.each(["v3", "v4"] as const)(
    "passes the complete auth object to %s",
    (version) => {
      const { connection, connect, options } = setup(version)
      const auth = { user: "alex", tenant: 42, flags: { preview: true } }
      connection.connect({
        ...options,
        auth: { type: "JSON", value: JSON.stringify(auth) },
      })
      expect(connect).toHaveBeenCalledWith(url, { path, auth })
    }
  )

  it.each(["", '{"key":"private",}', "null", "[]", "true", '"string"'])(
    "rejects %j without connecting or logging its contents",
    (value) => {
      const { connection, connect, event, options } = setup()
      connection.connect({ ...options, auth: { type: "JSON", value } })
      expect(connect).not.toHaveBeenCalled()
      expect(connection.connectionState$.value).toBe("DISCONNECTED")
      expect(event).toHaveBeenCalledTimes(1)
      expect(event).toHaveBeenCalledWith({
        time: expect.any(Number),
        type: "ERROR",
        error: { type: "INVALID_AUTH", value: null },
      })
    }
  )

  it("does not silently drop custom auth on v2", () => {
    const { connection, connect, event, options } = setup("v2")
    connection.connect({
      ...options,
      auth: { type: "JSON", value: '{"user":"alex"}' },
    })
    expect(connect).not.toHaveBeenCalled()
    expect(event).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "ERROR",
        error: { type: "UNSUPPORTED_AUTH", value: null },
      })
    )
  })

  it("continues to send bearer tokens as token", () => {
    const { connection, connect, options } = setup()
    connection.connect({ ...options, auth: { type: "Bearer", token: "test" } })
    expect(connect).toHaveBeenCalledWith(url, { path, auth: { token: "test" } })
  })

  it("omits auth when disabled", () => {
    const { connection, connect, options } = setup()
    connection.connect({ ...options, auth: undefined })
    expect(connect).toHaveBeenCalledWith(url, { path })
  })
})
