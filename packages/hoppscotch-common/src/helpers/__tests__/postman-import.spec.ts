import * as E from "fp-ts/Either"
import { describe, expect, it } from "vitest"

import { hoppPostmanImporter } from "../import-export/import/postman"

const postmanCollectionWithArrayHeader = JSON.stringify({
  info: {
    name: "Array Header Import",
    schema:
      "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
  },
  item: [
    {
      name: "Import Array Header",
      request: {
        method: "GET",
        header: [
          {
            key: "Authorization",
            value: ["Basic xxxxx", "Basic xxxxxxxxxxxx="],
          },
          {
            key: "Content-Type",
            value: "application/x-www-form-urlencoded",
          },
        ],
        url: "https://echo.hoppscotch.io/get",
      },
    },
  ],
})

describe("Postman importer", () => {
  it("coerces array header values instead of crashing during import", async () => {
    const result = await hoppPostmanImporter([
      postmanCollectionWithArrayHeader,
    ])()

    expect(E.isRight(result)).toBe(true)

    if (E.isLeft(result)) {
      throw new Error("Expected Postman import to succeed")
    }

    expect(result.right[0].requests[0].headers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          key: "Authorization",
          value: "Basic xxxxx,Basic xxxxxxxxxxxx=",
          active: true,
        }),
        expect.objectContaining({
          key: "Content-Type",
          value: "application/x-www-form-urlencoded",
          active: true,
        }),
      ])
    )
  })

  it("keeps Postman path variables editable without replacing literal values", async () => {
    const request = {
      method: "GET",
      url: {
        protocol: "http",
        host: ["localhost"],
        port: "9099",
        path: ["users", ":userId", "orders", ":orderId", "42", ":orderId.json"],
        variable: [
          { key: "userId", value: "5" },
          { key: "orderId", value: "42" },
        ],
        query: [{ key: "page", value: "42" }],
      },
    }
    const collection = {
      info: { name: "Path variables" },
      item: [{ name: "Get order", request }],
    }
    const result = await hoppPostmanImporter([JSON.stringify(collection)])()
    if (E.isLeft(result)) throw new Error("Expected Postman import to succeed")

    expect(result.right[0].requests[0]).toMatchObject({
      endpoint:
        "http://localhost:9099/users/<<userId>>/orders/<<orderId>>/42/<<orderId>>.json",
      requestVariables: [
        { key: "userId", value: "5", active: true },
        { key: "orderId", value: "42", active: true },
      ],
      params: [{ key: "page", value: "42" }],
    })
  })
})
