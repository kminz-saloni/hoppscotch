import { describe, expect, it } from "vitest"
import { interfaceLanguages } from "../interfaceLanguages"
import jsonToLanguage from "../json-to-language"

const typedDict = async (value: unknown) => {
  const result = await jsonToLanguage(
    interfaceLanguages["Python (TypedDict)"],
    JSON.stringify(value)
  )
  return result.lines.join("\n")
}

describe("Python TypedDict response types", () => {
  it("preserves JSON keys including keywords, quotes and hyphens", async () => {
    const code = await typedDict({
      "sort-name": "artist",
      class: 1,
      'a"b': true,
    })
    expect(code).toContain('JSONSchema = TypedDict("JSONSchema", {')
    expect(code).toContain('"sort-name": str')
    expect(code).toContain('"class": int')
    expect(code).toContain('"a\\"b": bool')
  })

  it("describes nested arrays without coercing JSON strings", async () => {
    const code = await typedDict({
      artists: [{ id: "123", active: "true", born: "2024-02-01" }],
    })
    expect(code).toContain('Artist = TypedDict("Artist", {')
    expect(code).toContain('"artists": List[Artist]')
    expect(code).toContain('"id": str')
    expect(code).toContain('"active": str')
    expect(code).toContain('"born": str')
  })

  it("distinguishes missing keys from nullable values", async () => {
    const code = await typedDict([
      { id: 1, label: "abc", extra: true },
      { id: 2, label: null },
    ])
    expect(code).toContain('"label": Optional[str]')
    expect(code).toContain('"extra": NotRequired[bool]')
    expect(code).toContain("JSONSchema = List[")
  })

  it("avoids shadowing typing imports with nested object names", async () => {
    const code = await typedDict({
      typed_dict: { id: 1 },
      not_required: { name: "test" },
    })
    expect(code).not.toMatch(/^(TypedDict|NotRequired) = /m)
    expect(code).toContain('"typed_dict": TypedDictClass')
    expect(code).toContain('"not_required": NotRequiredClass')
  })

  it("emits a type alias for a top-level array of primitives", async () => {
    expect(await typedDict([1, 2])).toContain("JSONSchema = List[int]")
  })

  it("emits a usable type alias for a null response", async () => {
    expect(await typedDict(null)).toContain("JSONSchema = Literal[None]")
  })

  it("keeps the existing Python class option", async () => {
    const result = await jsonToLanguage("python", '{"name":"artist"}')
    expect(result.lines).toContain("class JSONSchema:")
  })
})
