import { foldable, syntaxTree } from "@codemirror/language"
import { EditorState } from "@codemirror/state"
import { jsoncLanguage } from "@shopify/lang-jsonc"
import { describe, expect, it } from "vitest"
import jsonParse from "../../../jsonParse"
import { jsonResponseFolding } from "../jsonResponseFolding"

const foldLine = (state: EditorState, number: number) => {
  const { from, to } = state.doc.line(number)
  return foldable(state, from, to)
}

describe("JSON response folding", () => {
  it("folds parents before the editor has parsed their closing delimiters", () => {
    const doc = JSON.stringify(
      {
        items: Array.from({ length: 5000 }, (_, id) => ({
          id,
          text: 'a ] } " string',
        })),
        tail: true,
      },
      null,
      2
    )
    const ast = jsonParse(doc)
    const state = EditorState.create({
      doc,
      extensions: [jsoncLanguage, jsonResponseFolding(() => ast)],
    })

    expect(syntaxTree(state).length).toBeLessThan(doc.length)
    expect(foldLine(state, 1)).toEqual({ from: 1, to: doc.length - 1 })
    expect(foldLine(state, 2)).toEqual({
      from: state.doc.line(2).to,
      to: doc.lastIndexOf("]"),
    })
    const lastItem = doc.lastIndexOf("{")
    expect(foldLine(state, state.doc.lineAt(lastItem).number)).toEqual({
      from: lastItem + 1,
      to: doc.lastIndexOf("}", doc.lastIndexOf("]")),
    })
    expect(foldLine(state, 4)).toBeNull()
  })

  it("uses the new response after replacing a large document", () => {
    const first = JSON.stringify([Array(3000).fill(1)], null, 2)
    const next = JSON.stringify([Array(4000).fill(2), {}], null, 2)
    let ast = jsonParse(first)
    const state = EditorState.create({
      doc: first,
      extensions: [jsoncLanguage, jsonResponseFolding(() => ast)],
    })
    expect(foldLine(state, 1)?.to).toBe(first.length - 1)
    ast = jsonParse(next)
    const updated = state.update({
      changes: { from: 0, to: first.length, insert: next },
    }).state
    expect(foldLine(updated, 1)?.to).toBe(next.length - 1)
    expect(foldLine(updated, updated.doc.lines - 1)).toBeNull()
  })

  it("ignores stale outline offsets when the document changes", () => {
    const doc = JSON.stringify(Array(3000).fill(1), null, 2)
    const state = EditorState.create({
      doc,
      extensions: [jsoncLanguage, jsonResponseFolding(() => jsonParse("[1]"))],
    })
    expect(foldLine(state, 1)).toBeNull()
  })

  it("leaves native folding available for a fully parsed document", () => {
    const state = EditorState.create({
      doc: "[\n  1\n]",
      extensions: [jsoncLanguage, jsonResponseFolding(() => null)],
    })
    expect(foldLine(state, 1)).toEqual({ from: 1, to: 6 })
  })
})
