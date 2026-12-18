import { getDefaultRESTRequest, HoppRESTRequest } from "@hoppscotch/data"
import * as O from "fp-ts/Option"
import { describe, expect, it } from "vitest"
import { generateCode } from "../index"

const curl = (endpoint: string, params: HoppRESTRequest["params"] = []) => {
  const result = generateCode("shell-curl", {
    ...getDefaultRESTRequest(),
    endpoint,
    params,
  })
  if (O.isNone(result)) throw new Error("Failed to generate cURL")
  return result.value
}

describe("Shell cURL query encoding", () => {
  it("keeps bracketed keys encoded on every generation with a variable", () => {
    const endpoint =
      "https://example.com/items?sort[0][field]=id&sort[0][order]=asc"
    const params = [
      { key: "page[size]", value: "2", active: true, description: "" },
      {
        key: "filter[user]",
        value: "<<token>>",
        active: true,
        description: "",
      },
    ]

    const expected =
      "https://example.com/items?page%5Bsize%5D=2&filter%5Buser%5D=<<token>>&sort%5B0%5D%5Bfield%5D=id&sort%5B0%5D%5Border%5D=asc"
    const first = curl(endpoint, params)
    expect(first).toContain(expected)
    expect(curl(endpoint, params)).toBe(first)
  })

  it("preserves encoded separators and repeated keys alongside a path variable", () => {
    const endpoint =
      "https://[::1]/<<user.id>>/a%2Fb?tag[]=a%26b&tag[]=c%2Bd#results"
    expect(curl(endpoint)).toContain(
      "https://[::1]/<<user.id>>/a%2Fb?tag%5B%5D=a%26b&tag%5B%5D=c%2Bd#results"
    )
  })

  it("keeps inline bracketed keys when overriding request parameters", () => {
    const endpoint =
      "https://example.com/items?page[size]=2&trash=0&filter[inDomain]=admin_client"
    const params = [
      { key: "page[size]", value: "10", active: true, description: "" },
      { key: "filter[id]", value: "1", active: false, description: "" },
    ]
    expect(curl(endpoint, params)).toContain(
      "https://example.com/items?page%5Bsize%5D=2&trash=0&filter%5BinDomain%5D=admin_client"
    )
  })

  it("does not double-encode existing query escapes without variables", () => {
    expect(curl("https://example.com/?filter%5Bid%5D=1")).toContain(
      "https://example.com/?filter%5Bid%5D=1"
    )
  })
})
