import { inject, provide, ref, type InjectionKey } from "vue"

const filterKey: InjectionKey<ReturnType<typeof createJSONResponseFilter>> =
  Symbol("jsonResponseFilter")

function createJSONResponseFilter() {
  const filterVisible = ref(false)
  const filterQueryText = ref("")

  const toggleFilterState = () => {
    filterQueryText.value = ""
    filterVisible.value = !filterVisible.value
  }

  return { filterVisible, filterQueryText, toggleFilterState }
}

// The request tab outlives the JSON lens, which unmounts while a request loads.
export function provideJSONResponseFilter() {
  provide(filterKey, createJSONResponseFilter())
}

export function useJSONResponseFilter() {
  // Examples and test runner results have no request tab provider.
  return inject(filterKey, createJSONResponseFilter, true)
}
