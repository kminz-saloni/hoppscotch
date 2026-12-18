import { expect, it, vi } from "vitest"
import { SIOConnection } from "../realtime/SIOConnection"

vi.mock("~/platform", () => ({ platform: {} }))

it("only sends heartbeats while connected and reserves acknowledgements for manual messages", () => {
  const connection = new SIOConnection()
  const emit = vi.fn()
  connection.socket = { connect: vi.fn(), close: vi.fn(), on: vi.fn(), emit }
  const log = vi.fn()
  connection.event$.subscribe(log)

  connection.connectionState$.next("CONNECTING")
  connection.sendHeartbeat("early")
  expect(emit).not.toHaveBeenCalled()
  connection.connectionState$.next("CONNECTED")
  connection.sendHeartbeat("alive")
  expect(emit).toHaveBeenCalledWith("heartbeat", "alive")
  expect(log).toHaveBeenCalledWith({
    type: "MESSAGE_SENT",
    time: expect.any(Number),
    message: { eventName: "heartbeat", value: "alive" },
  })

  connection.sendMessage({ eventName: "chat", message: "hello" })
  expect(emit).toHaveBeenCalledWith("chat", "hello", expect.any(Function))
  connection.disconnect()
  connection.sendHeartbeat("late")
  expect(emit).toHaveBeenCalledTimes(2)
})
