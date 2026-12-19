import {
  quicktype,
  InputData,
  jsonInputForTargetLanguage,
} from "quicktype-core"
import { InterfaceLanguage } from "./interfaceLanguages"
import { PythonTypedDictTarget } from "./python-typed-dict"

async function jsonToLanguage(
  targetLanguage: InterfaceLanguage,
  jsonString: string
) {
  const isTypedDict = targetLanguage === "python-typed-dict"
  const lang = isTypedDict ? new PythonTypedDictTarget() : targetLanguage
  const jsonInput = jsonInputForTargetLanguage(lang)

  await jsonInput.addSource({
    name: "JSONSchema",
    samples: [jsonString],
  })

  const inputData = new InputData()
  inputData.addInput(jsonInput)

  return await quicktype({
    inputData,
    lang,
    ...(isTypedDict && { inferEnums: false, inferMaps: false }),
    rendererOptions: {
      "just-types": true,
    },
  })
}

export default jsonToLanguage
