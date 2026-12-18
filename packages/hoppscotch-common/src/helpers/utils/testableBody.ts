import { visit } from "jsonc-parser"
import { isJSONContentType } from "./contenttypes"

// Quote unsafe integer tokens before JSON.parse rounds them. Strings can cross
// the script sandbox boundary and be stored in environment variables verbatim.
const preserveUnsafeIntegers = (body: string) => {
  if (!/\d{16}/.test(body)) return body

  let result = ""
  let start = 0
  visit(body, {
    onLiteralValue(value, offset, length) {
      if (typeof value !== "number" || Number.isSafeInteger(value)) return

      const token = body.slice(offset, offset + length)
      if (!/^-?\d+$/.test(token)) return

      result += body.slice(start, offset) + `"${token}"`
      start = offset + length
    },
  })

  return result + body.slice(start)
}

export const parseTestableBody = (
  rawBody: string,
  contentType: string | undefined
) => {
  if (!contentType || !isJSONContentType(contentType)) return rawBody

  try {
    return JSON.parse(preserveUnsafeIntegers(rawBody))
  } catch {
    return rawBody
  }
}
