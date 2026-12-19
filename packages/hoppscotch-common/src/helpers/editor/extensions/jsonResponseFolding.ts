import { foldService, syntaxTree } from "@codemirror/language"
import type { JSONObjectMember, JSONValue } from "../../jsonParse"

// Children are ordered by source offset. Avoid walking every preceding
// sibling when the viewport is near the end of a large array.
function containerAt(node: JSONValue, offset: number) {
  while (node.kind === "Object" || node.kind === "Array") {
    if (node.start === offset) return node

    const children: (JSONObjectMember | JSONValue)[] =
      node.kind === "Object" ? node.members : node.values
    let low = 0
    let high = children.length
    while (low < high) {
      const mid = Math.floor((low + high) / 2)
      if (children[mid].end <= offset) low = mid + 1
      else high = mid
    }

    const child = children[low]
    if (!child || child.start > offset) return null
    node = child.kind === "Member" ? child.value : child
  }
  return null
}

// CodeMirror only parses a limited distance past the viewport. Use the
// existing response outline for folds that extend beyond that partial tree.
export const jsonResponseFolding = (getRoot: () => JSONValue | null) =>
  foldService.of((state, from, to) => {
    if (from === to || syntaxTree(state).length === state.doc.length)
      return null

    // Pretty-printed JSON places opening delimiters at the end of the line.
    const opening = state.sliceDoc(to - 1, to)
    if (opening !== "[" && opening !== "{") return null

    const root = getRoot()
    if (!root || root.end !== state.doc.length) return null

    const container = containerAt(root, to - 1)
    return container ? { from: to, to: container.end - 1 } : null
  })
