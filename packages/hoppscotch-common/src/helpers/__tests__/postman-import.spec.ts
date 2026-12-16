import * as E from "fp-ts/Either"
import { describe, expect, it } from "vitest"

import { IMPORTER_INVALID_FILE_FORMAT } from "../import-export/import"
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
  it("rejects an OpenAPI document instead of creating an empty collection", async () => {
    const openAPI = JSON.stringify({
      openapi: "3.0.3",
      info: { title: "Pets", version: "1.0.0" },
      paths: {
        "/pets": { get: { responses: { 200: { description: "OK" } } } },
      },
    })

    const result = await hoppPostmanImporter([openAPI])()

    expect(result).toEqual(E.left(IMPORTER_INVALID_FILE_FORMAT))
  })

  it.each([
    { item: [] },
    { info: { name: "Missing items" } },
    { info: { name: "Invalid items" }, item: {} },
  ])(
    "rejects the entire batch if a file has an invalid collection structure: %j",
    async (invalid) => {
      const result = await hoppPostmanImporter([
        postmanCollectionWithArrayHeader,
        JSON.stringify(invalid),
      ])()

      expect(result).toEqual(E.left(IMPORTER_INVALID_FILE_FORMAT))
    }
  )

  it("accepts an empty Postman collection without a schema URL", async () => {
    const empty = JSON.stringify({ info: { name: "Empty" }, item: [] })
    const result = await hoppPostmanImporter([empty])()

    expect(result).toMatchObject(E.right([{ name: "Empty", requests: [] }]))
  })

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
})
