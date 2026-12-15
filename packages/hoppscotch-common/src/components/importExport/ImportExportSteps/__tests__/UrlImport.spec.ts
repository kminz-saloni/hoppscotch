import * as E from "fp-ts/Either"
import { afterEach, describe, expect, it, vi } from "vitest"
import { createApp, h, nextTick, type App } from "vue"
import UrlImport from "../UrlImport.vue"

const { execute, error, setActive } = vi.hoisted(() => ({
  execute: vi.fn(),
  error: vi.fn(),
  setActive: vi.fn(),
}))

vi.mock("@composables/i18n", () => ({ useI18n: () => (key: string) => key }))
vi.mock("~/composables/toast", () => ({ useToast: () => ({ error }) }))
vi.mock("~/services/kernel-interceptor.service", () => ({
  KernelInterceptorService: {
    execute,
    getCurrentId: () => "browser",
    setActive,
  },
}))
vi.mock("~/platform/std/kernel-interceptors/proxy", () => ({
  ProxyKernelInterceptorService: { id: "proxy" },
}))
vi.mock("dioc/vue", () => ({ useService: (service: unknown) => service }))

const respond = (status: number, text: string) => {
  const body = {
    body: new TextEncoder().encode(text),
    mediaType: "application/json",
  }
  execute.mockReturnValueOnce({
    response: Promise.resolve(E.right({ status, body })),
  })
}

let app: App

afterEach(() => {
  app.unmount()
  vi.clearAllMocks()
})

async function mountImport(
  fetchLogic?: () => Promise<E.Either<unknown, unknown>>
) {
  const imported = vi.fn()
  const root = document.createElement("div")
  app = createApp(UrlImport, {
    caption: "import.from_url",
    fetchLogic,
    onImportFromURL: imported,
  })
  app.component("HoppButtonPrimary", () => h("button"))
  app.component("IconLucideCheckCircle", () => null)
  app.component("IconLucideAlertTriangle", () => null)
  app.directive("focus", {})
  app.mount(root)

  const input = root.querySelector("input")!
  input.value = "https://example.com/openapi"
  input.dispatchEvent(new Event("input"))
  await nextTick()

  const submit = async () => {
    root.querySelector("button")!.click()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
  return { imported, submit }
}

describe("URL import", () => {
  it("rejects a JSON error response before importing it", async () => {
    respond(404, '{"message":"Not found"}')
    const { imported, submit } = await mountImport()
    await submit()
    expect(imported).not.toHaveBeenCalled()
    expect(error).toHaveBeenCalledWith(
      "import.import_from_url_invalid_fetch (HTTP 404)"
    )
  })

  it("reports HTTP errors on proxy retry too", async () => {
    execute.mockReturnValueOnce({
      response: Promise.resolve(E.left({ error: { kind: "network" } })),
    })
    respond(503, "Unavailable")
    const { imported, submit } = await mountImport()
    await submit()
    expect(error).not.toHaveBeenCalled()
    await submit()
    expect(setActive.mock.calls).toEqual([["proxy"], ["browser"]])
    expect(imported).not.toHaveBeenCalled()
    expect(error).toHaveBeenCalledWith(
      "import.import_from_url_invalid_fetch (HTTP 503)"
    )
  })

  it("distinguishes a timeout from invalid content", async () => {
    execute.mockReturnValueOnce({
      response: Promise.resolve(E.left({ error: { kind: "timeout" } })),
    })
    const { imported, submit } = await mountImport()
    await submit()
    expect(imported).not.toHaveBeenCalled()
    expect(error).toHaveBeenCalledWith("import.import_from_url_invalid_fetch")
  })

  it("keeps custom source errors separate from HTTP statuses", async () => {
    const { submit } = await mountImport(async () => E.left("REQUEST_FAILED"))
    await submit()
    expect(execute).not.toHaveBeenCalled()
    expect(error).toHaveBeenCalledWith("import.failed")
  })

  it("keeps the format error for malformed successful responses", async () => {
    respond(200, "openapi: [")
    const { imported, submit } = await mountImport()
    await submit()
    expect(imported).not.toHaveBeenCalled()
    expect(error).toHaveBeenCalledWith("import.failed")
  })

  it("still imports a successful YAML response", async () => {
    respond(200, "openapi: 3.0.1")
    const { imported, submit } = await mountImport()
    await submit()
    expect(imported).toHaveBeenCalledWith('{"openapi":"3.0.1"}')
    expect(error).not.toHaveBeenCalled()
  })
})
