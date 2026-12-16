import { describe, expect, test } from "vitest"
import { decodeResponseBody, isJSONContentType } from "../contenttypes"

describe("isJSONContentType", () => {
  test("returns true for JSON content types", () => {
    expect(isJSONContentType("application/json")).toBe(true)
    expect(isJSONContentType("application/vnd.api+json")).toBe(true)
    expect(isJSONContentType("application/hal+json")).toBe(true)
    expect(isJSONContentType("application/ld+json")).toBe(true)
  })

  test("returns true for JSON types with charset specified", () => {
    expect(isJSONContentType("application/json; charset=utf-8")).toBe(true)
    expect(isJSONContentType("application/vnd.api+json; charset=utf-8")).toBe(
      true
    )
    expect(isJSONContentType("application/hal+json; charset=utf-8")).toBe(true)
    expect(isJSONContentType("application/ld+json; charset=utf-8")).toBe(true)
  })

  test("returns false for non-JSON content types", () => {
    expect(isJSONContentType("application/xml")).toBe(false)
    expect(isJSONContentType("text/html")).toBe(false)
    expect(isJSONContentType("application/x-www-form-urlencoded")).toBe(false)
    expect(isJSONContentType("foo/jsoninword")).toBe(false)
  })

  test("returns false for non-JSON content types with charset", () => {
    expect(isJSONContentType("application/xml; charset=utf-8")).toBe(false)
    expect(isJSONContentType("text/html; charset=utf-8")).toBe(false)
    expect(
      isJSONContentType("application/x-www-form-urlencoded; charset=utf-8")
    ).toBe(false)
    expect(isJSONContentType("foo/jsoninword; charset=utf-8")).toBe(false)
  })

  test("returns false for null/undefined", () => {
    expect(isJSONContentType(null)).toBe(false)
    expect(isJSONContentType(undefined)).toBe(false)
  })
})

describe("decodeResponseBody", () => {
  // The bytes for 你好 in GBK and GB2312, inside a JSON string.
  const body = new Uint8Array([0x22, 0xc4, 0xe3, 0xba, 0xc3, 0x22]).buffer

  test.each([
    "application/json; charset=gb2312",
    'application/vnd.api+json; version=1; CHARSET = "GBK"',
  ])("decodes %s before parsing JSON", (contentType) => {
    expect(JSON.parse(decodeResponseBody(body, contentType))).toBe("你好")
  })

  test("uses the declared charset rather than a fixed legacy encoding", () => {
    const latin1 = new Uint8Array([0x22, 0x63, 0x61, 0x66, 0xe9, 0x22]).buffer
    expect(
      decodeResponseBody(latin1, "application/json; charset=iso-8859-1")
    ).toBe('"café"')
  })

  test.each([
    undefined,
    "application/json",
    "application/json; charset=not-a-charset",
    'application/json; profile="example;charset=gbk"',
    "text/plain; charset=gbk",
  ])("keeps UTF-8 decoding for %s", (contentType) => {
    const utf8 = new TextEncoder().encode('"你好"').buffer
    expect(decodeResponseBody(utf8, contentType)).toBe('"你好"')
  })
})
