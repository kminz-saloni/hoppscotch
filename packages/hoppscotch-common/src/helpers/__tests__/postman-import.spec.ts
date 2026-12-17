import { HoppRESTAuth } from "@hoppscotch/data"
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
  it.each([
    {
      fields: {
        grant_type: "client_credentials",
        client_authentication: "body",
      },
      expected: {
        grantType: "CLIENT_CREDENTIALS",
        authEndpoint: "<<base>>/token",
        clientAuthentication: "IN_BODY",
        clientSecret: "<<secret>>",
      },
    },
    {
      fields: {
        grant_type: "client_credentials",
        client_authentication: "header",
      },
      expected: {
        grantType: "CLIENT_CREDENTIALS",
        clientAuthentication: "AS_BASIC_AUTH_HEADERS",
      },
    },
    {
      fields: {
        grant_type: "password_credentials",
        username: "{{user}}",
        password: "{{pass}}",
      },
      expected: {
        grantType: "PASSWORD",
        authEndpoint: "<<base>>/token",
        username: "<<user>>",
        password: "<<pass>>",
      },
    },
    {
      fields: { grant_type: "implicit" },
      expected: { grantType: "IMPLICIT", authEndpoint: "<<base>>/authorize" },
    },
    {
      fields: { grant_type: "authorization_code_with_pkce" },
      expected: {
        grantType: "AUTHORIZATION_CODE",
        isPKCE: true,
        codeVerifierMethod: "S256",
      },
    },
    {
      fields: {
        grant_type: "authorization_code",
        usePkce: "true",
        challengeAlgorithm: "plain",
      },
      expected: {
        grantType: "AUTHORIZATION_CODE",
        isPKCE: true,
        codeVerifierMethod: "plain",
      },
    },
    {
      fields: {},
      expected: {
        grantType: "AUTHORIZATION_CODE",
        isPKCE: false,
        tokenEndpoint: "<<base>>/token",
      },
    },
  ])(
    "imports Postman OAuth 2.0 settings $fields",
    async ({ fields, expected }) => {
      const oauth2 = Object.entries({
        clientId: "{{client}}",
        clientSecret: "{{secret}}",
        authUrl: "{{base}}/authorize",
        accessTokenUrl: "{{base}}/token",
        ...fields,
      }).map(([key, value]) => ({ key, value, type: "string" }))
      const request = {
        method: "GET",
        url: "https://example.com",
        auth: { type: "oauth2", oauth2 },
      }
      const collection = {
        info: { name: "OAuth 2.0" },
        item: [{ name: "Example", request }],
      }
      const result = await hoppPostmanImporter([JSON.stringify(collection)])()
      if (E.isLeft(result))
        throw new Error("Expected Postman import to succeed")

      const auth = HoppRESTAuth.parse(result.right[0].requests[0].auth)
      expect(auth).toMatchObject({
        authType: "oauth-2",
        grantTypeInfo: { clientID: "<<client>>", ...expected },
      })
    }
  )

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
