import { EditorView } from "@codemirror/view"
import { rawKeyValueEntriesToString } from "@hoppscotch/data"

const decode = (part: string) => decodeURIComponent(part.replace(/\+/g, " "))

export const multipartPaste = EditorView.clipboardInputFilter.of(
  (text, { doc, selection }) => {
    // A query string pasted inside a field is part of its value.
    const { from, to } = selection.main
    if (
      selection.ranges.length !== 1 ||
      from !== doc.lineAt(from).from ||
      to !== doc.lineAt(to).to
    )
      return text

    // Only recognize a list of form pairs, not bulk rows, comments or URLs.
    if (!text.includes("&") || /[\s:#?]/.test(text)) return text

    const entries = []
    for (const pair of text.split("&")) {
      const separator = pair.indexOf("=")
      if (separator < 1) return text
      try {
        entries.push({
          key: decode(pair.slice(0, separator)),
          value: decode(pair.slice(separator + 1)),
          active: true,
        })
      } catch {
        // Preserve the original paste if any field has invalid escapes.
        return text
      }
    }
    return rawKeyValueEntriesToString(entries)
  }
)
