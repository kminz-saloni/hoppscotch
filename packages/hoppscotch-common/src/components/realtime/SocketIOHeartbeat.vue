<template>
  <div class="flex flex-col items-start space-y-4 p-4">
    <p class="text-secondaryLight">{{ t("socketio.heartbeat_description") }}</p>
    <label class="flex flex-col space-y-2">
      <span>{{ t("socketio.heartbeat_interval") }}</span>
      <input
        v-model.number="seconds"
        class="rounded border border-divider bg-primary px-3 py-2"
        type="number"
        min="1"
        :max="maxSeconds"
        :aria-invalid="!validInterval"
        :disabled="isActive"
      />
      <span v-if="!validInterval" role="alert" class="text-red-500">
        {{ t("socketio.heartbeat_interval_error", { max: maxSeconds }) }}
      </span>
    </label>
    <label class="flex w-full flex-col space-y-2">
      <span>{{ t("request.payload") }}</span>
      <textarea
        v-model="payload"
        class="rounded border border-divider bg-primary p-3 font-mono"
        rows="3"
        spellcheck="false"
        :disabled="isActive"
      />
    </label>
    <HoppButtonPrimary
      :label="isActive ? t('action.stop') : t('action.start')"
      :disabled="!isConnected || !validInterval"
      @click="isActive ? pause() : resume()"
    />
  </div>
</template>

<script setup lang="ts">
import { useIntervalFn } from "@vueuse/core"
import { computed, onDeactivated, ref, watch } from "vue"
import { useI18n } from "@composables/i18n"

const props = defineProps<{ isConnected: boolean }>()
const emit = defineEmits<{
  (event: "heartbeat", payload: string): void
}>()
const t = useI18n()

const seconds = ref(30)
const payload = ref("ping")
// Longer delays overflow the signed 32-bit timer and can fire immediately.
const maxSeconds = Math.floor(2147483647 / 1000)
const validInterval = computed(
  () =>
    Number.isInteger(seconds.value) &&
    seconds.value >= 1 &&
    seconds.value <= maxSeconds
)

const { isActive, pause, resume } = useIntervalFn(
  () => emit("heartbeat", payload.value),
  () => seconds.value * 1000,
  { immediate: false }
)

watch(
  () => props.isConnected,
  (connected) => {
    if (!connected) pause()
  }
)
onDeactivated(pause)
</script>
