import { expect, it } from "vitest"
import { createApp, h, nextTick, ref } from "vue"
import {
  provideJSONResponseFilter,
  useJSONResponseFilter,
} from "../json-response-filter"

it("keeps the jq filter across lens remounts only in its own request tab", async () => {
  const loading = ref(false)
  const filters: ReturnType<typeof useJSONResponseFilter>[] = []
  const Lens = {
    setup() {
      filters.push(useJSONResponseFilter())
      return () => null
    },
  }
  const Tab = {
    setup() {
      provideJSONResponseFilter()
      return () => (loading.value ? null : h(Lens))
    },
  }
  const app = createApp(() => [h(Tab), h(Tab)])
  app.mount(document.createElement("div"))

  try {
    filters[0].toggleFilterState()
    filters[0].filterQueryText.value = ".items[]"
    loading.value = true
    await nextTick()
    filters.length = 0
    loading.value = false
    await nextTick()

    const [first, second] = filters
    expect(first.filterVisible.value).toBe(true)
    expect(first.filterQueryText.value).toBe(".items[]")
    expect(second.filterVisible.value).toBe(false)
    expect(second.filterQueryText.value).toBe("")

    first.toggleFilterState()
    expect(first.filterVisible.value).toBe(false)
    expect(first.filterQueryText.value).toBe("")
  } finally {
    app.unmount()
  }
})
