<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Banknote } from 'lucide-vue-next'
import BaseModal from '@/components/ui/BaseModal.vue'

const props = withDefaults(
  defineProps<{
    open: boolean
    loading?: boolean
  }>(),
  {
    loading: false,
  },
)

const emit = defineEmits<{
  close: []
  confirm: [amount: number]
}>()

const amount = ref('')
const amountValue = computed(() => {
  const normalizedAmount = amount.value.trim().replace(',', '.')
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalizedAmount)) return null
  const parsedAmount = Number(normalizedAmount)
  return Number.isFinite(parsedAmount) ? parsedAmount : null
})

watch(
  () => props.open,
  (open) => {
    if (open) amount.value = ''
  },
)

function confirm() {
  if (amountValue.value === null) return
  emit('confirm', amountValue.value)
}
</script>

<template>
  <BaseModal
    :open="props.open"
    title="Corte de caja"
    subtitle="Ingresa el total que contaste en caja."
    :icon="Banknote"
    :loading="props.loading"
    submit-text="Confirmar corte"
    @close="emit('close')"
    @submit="confirm"
  >
    <div>
      <label for="cash-cut-amount" class="mb-2 block text-sm font-semibold text-secondary-700">
        Total contado
      </label>
      <div class="flex items-center rounded-xl border border-neutral-200 bg-neutral-50 px-4 focus-within:border-primary-600">
        <span class="mr-2 text-neutral-500" aria-hidden="true">$</span>
        <input
          id="cash-cut-amount"
          v-model="amount"
          type="text"
          inputmode="decimal"
          placeholder="0.00"
          required
          class="w-full bg-transparent py-3 text-secondary-900 outline-none"
        />
      </div>
      <p class="mt-2 text-sm text-neutral-500">
        El total contado solo se enviará al confirmar el corte.
      </p>
    </div>

    <template #footer="{ close, loading, submit }">
      <button
        type="button"
        :disabled="loading"
        class="rounded-xl border border-neutral-200 bg-white px-6 py-3 text-sm font-semibold text-secondary-700 transition-colors hover:bg-neutral-200 disabled:opacity-50"
        @click="close"
      >
        Cancelar
      </button>
      <button
        type="button"
        :disabled="loading || amountValue === null"
        class="rounded-xl bg-primary-600 px-8 py-3 text-sm font-bold text-white shadow-md transition-colors hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-60"
        @click="submit"
      >
        {{ loading ? 'Registrando…' : 'Confirmar corte' }}
      </button>
    </template>
  </BaseModal>
</template>
