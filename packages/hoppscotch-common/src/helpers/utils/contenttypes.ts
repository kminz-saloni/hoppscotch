import { ValidContentTypes } from "@hoppscotch/data"

export type Content = "json" | "xml" | "multipart" | "html" | "plain" | "binary"

export const knownContentTypes: Record<ValidContentTypes, Content> = {
  "application/json": "json",
  "application/ld+json": "json",
  "application/hal+json": "json",
  "application/vnd.api+json": "json",
  "application/xml": "xml",
  "application/x-www-form-urlencoded": "multipart",
  "multipart/form-data": "multipart",
  "application/octet-stream": "binary",
  "text/html": "html",
  "text/plain": "plain",
  "text/xml": "xml",
}

type ContentTypeTitle =
  | "request.content_type_titles.text"
  | "request.content_type_titles.structured"
  | "request.content_type_titles.others"
  | "request.content_type_titles.binary"

type SegmentedContentType = {
  title: ContentTypeTitle
  contentTypes: ValidContentTypes[]
}

export const segmentedContentTypes: SegmentedContentType[] = [
  {
    title: "request.content_type_titles.text",
    contentTypes: [
      "application/json",
      "application/ld+json",
      "application/hal+json",
      "application/vnd.api+json",
      "application/xml",
      "text/xml",
    ],
  },
  {
    title: "request.content_type_titles.structured",
    contentTypes: ["application/x-www-form-urlencoded", "multipart/form-data"],
  },
  {
    title: "request.content_type_titles.binary",
    contentTypes: ["application/octet-stream"],
  },
  {
    title: "request.content_type_titles.others",
    contentTypes: ["text/html", "text/plain"],
  },
]

export function isJSONContentType(contentType: string) {
  return /\bjson\b/i.test(contentType)
}

// Some legacy APIs send JSON in a non-UTF-8 encoding. Leave the original
// bytes intact so downloading the response still returns the wire payload.
export function decodeResponseBody(body: ArrayBuffer, contentType?: string) {
  if (contentType && isJSONContentType(contentType.split(";", 1)[0])) {
    // Match whole parameters so a semicolon inside a quoted profile isn't a delimiter.
    const parameters = contentType.matchAll(
      /;\s*([^;=\s]+)\s*=\s*(?:"([^"]*)"|([^";\s]+))/g
    )
    for (const [, name, quoted, token] of parameters) {
      if (name.toLowerCase() !== "charset") continue

      try {
        return new TextDecoder(quoted ?? token).decode(body)
      } catch {
        // Unknown encoding label: fall back to the default JSON encoding.
        break
      }
    }
  }

  return new TextDecoder().decode(body)
}
