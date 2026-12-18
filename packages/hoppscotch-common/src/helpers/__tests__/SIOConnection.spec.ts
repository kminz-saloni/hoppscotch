import { afterEach, describe, expect, it, vi } from "vitest"
import { SIOConnection, SOCKET_CLIENTS } from "../realtime/SIOConnection"

vi.mock("~/platform", () => ({ platform: {} }))

const url = "https://example.com"
const path = "/custom"

describe("Socket.IO transport selection", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it.each(["v2", "v3", "v4"] as const)(
    "uses WebSocket without polling for %s",
    (clientVersion) => {
      const connect = vi
        .spyOn(SOCKET_CLIENTS[clientVersion].prototype, "connect")
        .mockImplementation(() => {})
      new SIOConnection().connect({
        url,
        path,
        clientVersion,
        transport: "websocket",
        auth: undefined,
      })
      expect(connect).toHaveBeenCalledWith(url, {
        path,
        transports: ["websocket"],
      })
    }
  )

  it("keeps bearer auth when forcing polling", () => {
    const connect = vi
      .spyOn(SOCKET_CLIENTS.v4.prototype, "connect")
      .mockImplementation(() => {})
    new SIOConnection().connect({
      url,
      path,
      clientVersion: "v4",
      transport: "polling",
      auth: { type: "Bearer", token: "test" },
    })
    expect(connect).toHaveBeenCalledWith(url, {
      path,
      transports: ["polling"],
      auth: { token: "test" },
    })
  })

  it("leaves the client's transport defaults intact in automatic mode", () => {
    const connect = vi
      .spyOn(SOCKET_CLIENTS.v4.prototype, "connect")
      .mockImplementation(() => {})
    new SIOConnection().connect({
      url,
      path,
      clientVersion: "v4",
      transport: "auto",
      auth: undefined,
    })
    expect(connect).toHaveBeenCalledWith(url, { path })
  })
})
