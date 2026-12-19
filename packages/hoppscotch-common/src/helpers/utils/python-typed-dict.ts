import {
  type ClassType,
  getOptionValues,
  PythonRenderer,
  PythonTargetLanguage,
  pythonOptions,
  type RenderContext,
  type StringTypeMapping,
  type Type,
} from "quicktype-core"

class TypedDictRenderer extends PythonRenderer {
  protected override forbiddenNamesForGlobalNamespace() {
    return [
      ...super.forbiddenNamesForGlobalNamespace(),
      "TypedDict",
      "NotRequired",
    ]
  }

  protected override declarationLine(type: Type) {
    const name = this.nameForNamedType(type)
    return [name, " = ", this.withTyping("TypedDict"), '("', name, '", {']
  }

  protected override emitClass(type: ClassType) {
    // Functional syntax preserves keys that aren't valid Python identifiers.
    this.declareType(type, () => {
      this.forEachClassProperty(type, "none", (_, key, property) => {
        const value = this.pythonType(property.type)
        this.emitLine(
          JSON.stringify(key),
          ": ",
          property.isOptional
            ? [this.withTyping("NotRequired"), "[", value, "]"]
            : value,
          ","
        )
      })
    })
    this.emitLine("})")
  }

  protected override emitClosingCode() {
    this.forEachTopLevel("none", (type, name) => {
      if (type.kind === "class") return

      // A bare "Name = None" defines a value instead of a type alias.
      const alias =
        type.kind === "null"
          ? [this.withTyping("Literal"), "[None]"]
          : this.pythonType(type)
      this.emitLine(name, " = ", alias)
    })
  }
}

export class PythonTypedDictTarget extends PythonTargetLanguage {
  // TypedDict describes decoded JSON, without quicktype's conversion helpers.
  override get stringTypeMapping(): StringTypeMapping {
    return new Map()
  }

  override get supportsOptionalClassProperties() {
    return true
  }

  protected override makeRenderer(context: RenderContext) {
    return new TypedDictRenderer(
      this,
      context,
      getOptionValues(pythonOptions, { "just-types": true })
    )
  }
}
