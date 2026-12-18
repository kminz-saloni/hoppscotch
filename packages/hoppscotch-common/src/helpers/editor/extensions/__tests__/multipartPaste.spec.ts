import { EditorView } from "@codemirror/view"
import { strictParseRawKeyValueEntriesE } from "@hoppscotch/data"
import { describe, expect, it } from "vitest"
import { multipartPaste } from "../multipartPaste"

function paste(text: string, doc = "", anchor = doc.length, head = anchor) {
  const view = new EditorView({
    doc,
    selection: { anchor, head },
    extensions: [multipartPaste],
  })
  try {
    const event = new Event("paste", { bubbles: true, cancelable: true })
    Object.defineProperty(event, "clipboardData", {
      value: { getData: () => text },
    })
    view.contentDOM.dispatchEvent(event)
    return view.state.doc.toString()
  } finally {
    view.destroy()
  }
}

describe("multipart bulk editor paste", () => {
  it("imports empty, repeated and percent-encoded DevTools fields in order", () => {
    const text = paste(
      "code=&productName=%E9%98%B2%E7%81%AB%E9%97%A8&tag=a+b&tag=x%2By"
    )
    expect(text).toBe("code: \nproductName: 防火门\ntag: a b\ntag: x+y")
  })

  it("escapes decoded delimiters and newlines when replacing entire rows", () => {
    const doc = "keep: yes\nold: value"
    const text = paste("%23a%3Ab=one%0Atwo&note=x%26y%3Dz", doc, 10, doc.length)
    expect(strictParseRawKeyValueEntriesE(text)).toEqual({
      _tag: "Right",
      right: [
        { key: "keep", value: "yes", active: true },
        { key: "#a:b", value: "one\ntwo", active: true },
        { key: "note", value: "x&y=z", active: true },
      ],
    })
  })

  it("splits on the first equals sign and decodes each field once", () => {
    expect(paste("token=YWJjZA==&value=%252B")).toBe(
      "token: YWJjZA==\nvalue: %2B"
    )
  })

  it("keeps a query string pasted into an existing value literal", () => {
    expect(paste("a=1&b=2", "query: ")).toBe("query: a=1&b=2")
  })

  it.each([
    "redirect: https://example.org/?a=1&b=2",
    "#key=value&other=value",
    "a: 1\nb: 2",
    "a=1",
    "a=1&missing",
    "a=1&=2",
    "a=1&b=%FF",
  ])("leaves non-form or malformed input unchanged: %s", (text) => {
    expect(paste(text)).toBe(text)
  })
})
