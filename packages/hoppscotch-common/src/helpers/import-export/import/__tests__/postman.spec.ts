import * as E from "fp-ts/Either"
import { describe, expect, it } from "vitest"

import { hoppPostmanImporter } from "../postman"

const importRequests = async (items: object[]) => {
  const collection = {
    info: {
      name: "API",
      schema:
        "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
    },
    item: [{ name: "Users", item: items }],
  }
  const result = await hoppPostmanImporter([JSON.stringify(collection)])()
  if (E.isLeft(result)) throw new Error(`Import failed: ${result.left}`)
  return result.right[0].folders[0].requests
}

describe("Postman request URLs", () => {
  it("treats a variable-only raw URL like its string equivalent", async () => {
    const [raw, plain] = await importRequests([
      { name: "Raw", request: { method: "GET", url: { raw: "{{somevar}}" } } },
      { name: "String", request: { method: "GET", url: "{{somevar}}" } },
    ])

    expect(raw.endpoint).toBe("<<somevar>>")
    expect(plain.endpoint).toBe(raw.endpoint)
  })

  it("imports a raw-only URL with a variable host and repeated query keys", async () => {
    const [request] = await importRequests([
      {
        name: "List",
        request: {
          method: "GET",
          url: { raw: "{{hostname}}/users?tag={{tag}}&tag=other" },
        },
      },
    ])

    expect(request.endpoint).toBe("<<hostname>>/users")
    expect(request.params).toMatchObject([
      { key: "tag", value: "<<tag>>" },
      { key: "tag", value: "other" },
    ])
  })

  it("keeps explicit query and path variable metadata on a raw URL", async () => {
    const [request] = await importRequests([
      {
        name: "Read",
        request: {
          method: "GET",
          url: {
            raw: "https://example.org/users/:id?archived=true",
            query: [{ key: "archived", value: "true", disabled: true }],
            variable: [{ key: "id", value: "42" }],
          },
        },
      },
    ])

    expect(request.endpoint).toBe("https://example.org/users/42")
    expect(request.params).toMatchObject([{ key: "archived", active: false }])
    expect(request.requestVariables).toMatchObject([{ key: "id", value: "42" }])
  })

  it("uses structured URLs as supplied and restores raw URLs in saved examples", async () => {
    const [request] = await importRequests([
      {
        name: "Read",
        request: {
          method: "GET",
          url: { raw: "{{stale}}/old", host: ["{{host}}"], path: ["users"] },
        },
        response: [
          {
            name: "OK",
            code: 200,
            status: "OK",
            body: "{}",
            originalRequest: {
              method: "GET",
              url: { raw: "{{host}}/example" },
            },
          },
        ],
      },
    ])

    expect(request.endpoint).toBe("<<host>>/users")
    expect(request.responses.OK.originalRequest.endpoint).toBe(
      "<<host>>/example"
    )
  })
})
