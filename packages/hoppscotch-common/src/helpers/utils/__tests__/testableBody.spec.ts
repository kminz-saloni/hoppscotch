import { describe, expect, it } from "vitest"
import { parseTestableBody } from "../testableBody"

describe("parseTestableBody", () => {
  it("keeps the exact ID from the response for use in post-request scripts", () => {
    const response = parseTestableBody(
      '{"idNode":984854404848596256,"count":42}',
      "application/json; charset=utf-8"
    )
    expect(response).toEqual({ idNode: "984854404848596256", count: 42 })
  })

  it("preserves signed integers outside the safe range in nested arrays", () => {
    const response = parseTestableBody(
      '{"ids":[-9007199254740992,-9007199254740991,9007199254740991,9007199254740992]}',
      "application/vnd.api+json"
    )
    expect(response).toEqual({
      ids: [
        "-9007199254740992",
        Number.MIN_SAFE_INTEGER,
        Number.MAX_SAFE_INTEGER,
        "9007199254740992",
      ],
    })
  })

  it("preserves a top-level integer beyond the unsigned 64-bit range", () => {
    expect(parseTestableBody("18446744073709551616", "application/json")).toBe(
      "18446744073709551616"
    )
  })

  it("does not rewrite keys, quoted digits, decimal or exponent literals", () => {
    const raw = String.raw`{"984854404848596256":"id=\"984854404848596256\"","values":[0.1234567890123456,1234567890123456e2,true,null]}`
    expect(parseTestableBody(raw, "application/json")).toEqual(JSON.parse(raw))
  })

  it.each(["{984854404848596256:1}", '{"id":984854404848596256,}'])(
    "returns the original text for invalid JSON (%s)",
    (raw) => {
      expect(parseTestableBody(raw, "application/json")).toBe(raw)
    }
  )

  it.each(["text/plain", undefined])(
    "leaves non-JSON bodies untouched (%s)",
    (type) => {
      const raw = '{"id":984854404848596256}'
      expect(parseTestableBody(raw, type)).toBe(raw)
    }
  )
})
