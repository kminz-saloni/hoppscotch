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

  it.each([
    {
      names: ["Success", "Success"],
      expected: ["Success", "Success (2)"],
    },
    {
      names: ["Success", "Success", "Success (2)", "Success"],
      expected: ["Success", "Success (3)", "Success (2)", "Success (4)"],
    },
  ])(
    "keeps all examples named $names without overwriting any",
    async ({ names, expected }) => {
      const request = { method: "GET", url: "https://example.com/items" }
      const collection = {
        info: { name: "Saved examples" },
        item: [
          {
            name: "List items",
            request,
            response: names.map((name, index) => ({
              name,
              originalRequest: {
                ...request,
                url: request.url + "?page=" + index,
              },
              code: 200,
              status: "OK",
              body: JSON.stringify({ page: index }),
            })),
          },
        ],
      }

      const result = await hoppPostmanImporter([JSON.stringify(collection)])()
      if (E.isLeft(result))
        throw new Error("Expected Postman import to succeed")

      const responses = result.right[0].requests[0].responses
      expect(Object.keys(responses)).toEqual(expected)
      expected.forEach((name, index) => {
        expect(responses[name]).toMatchObject({
          name,
          body: JSON.stringify({ page: index }),
          originalRequest: { params: [{ key: "page", value: String(index) }] },
        })
      })
    }
  )
})
