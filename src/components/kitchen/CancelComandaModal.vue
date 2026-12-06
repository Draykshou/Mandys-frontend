<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { CircleX, Loader2 } from 'lucide-vue-next'
import BaseModal from '@/components/ui/BaseModal.vue'

const props = withDefaults(
  defineProps<{
    open: boolean
    orderId: number
    loading?: boolean
  }>(),
  {
    loading: false,
  },
)

const emit = defineEmits<{
  close: []
  confirm: []
}>()

const confirmText = ref('')
const puedeConfirmar = computed(() => confirmText.value.trim() === 'CANCELAR')

watch(
  () => props.open,
  () => {
    confirmText.value = ''
  },
)

function confirmar() {
  if (!puedeConfirmar.value || props.loading) return
  emit('confirm')
}
</script>

<template>
  <BaseModal
    :open="open"
    :title="`Cancelar Comanda #${orderId}`"
    subtitle="Esta acción no se puede deshacer."
    :icon="CircleX"
    size="sm"
    :loading="loading"
    @close="emit('close')"
  >
    <div class="space-y-4">
      <p class="text-sm text-secondary-700">
        Para evitar cancelaciones accidentales, escribe
        <span class="rounded bg-red-50 px-1.5 py-0.5 font-mono font-bold text-red-700">CANCELAR</span>
        para confirmar.
      </p>

      <input
        v-model="confirmText"
        type="text"
        autocomplete="off"
        placeholder="CANCELAR"
        :disabled="loading"
        class="field-control field-control-ok h-11 px-3 font-mono tracking-wider"
        @keydown.enter.prevent="confirmar"
      />
    </div>

    <template #footer="{ close }">
      <button
        type="button"
        :disabled="loading"
        class="rounded-xl border border-neutral-200 bg-white px-5 py-2.5 text-sm font-semibold text-secondary-700 transition-colors hover:bg-neutral-200 disabled:opacity-50"
        @click="close"
      >
        Volver
      </button>

      <button
        type="button"
        :disabled="!puedeConfirmar || loading"
        class="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-red-700 active:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50"
        @click="confirmar"
      >
        <Loader2 v-if="loading" :size="16" class="animate-spin" />
        <span>{{ loading ? 'Cancelando…' : 'Confirmar cancelación' }}</span>
      </button>
    </template>
  </BaseModal>
</template>
