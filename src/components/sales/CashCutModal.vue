<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Banknote } from 'lucide-vue-next'
import BaseModal from '@/components/ui/BaseModal.vue'

const props = withDefaults(
  defineProps<{
    open: boolean
    comparisonAmount?: number
    branchName: string
    sending?: boolean
    emailEnabled?: boolean
    emailTestMode?: boolean
  }>(),
  {
    comparisonAmount: 1250.5,
    sending: false,
    emailEnabled: false,
    emailTestMode: false,
  },
)

const emit = defineEmits<{
  close: []
  cutConfirmed: []
  discrepancyReported: [report: {
    branchName: string
    declaredAmount: number
    theoreticalAmount: number
    reason: string
  }]
}>()

const amount = ref('')
const confirmedAmount = ref<number | null>(null)
const reason = ref('')
const reasonReview = ref(false)
const amountValue = computed(() => {
  const normalizedAmount = amount.value.trim().replace(',', '.')
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalizedAmount)) return null
  const parsedAmount = Number(normalizedAmount)
  return Number.isFinite(parsedAmount) ? parsedAmount : null
})
const differenceInCents = computed(() => {
  if (confirmedAmount.value === null) return null
  return Math.round((confirmedAmount.value - props.comparisonAmount) * 100)
})
const withinTolerance = computed(
  () => differenceInCents.value !== null && Math.abs(differenceInCents.value) <= 500,
)

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(value)

watch(
  () => props.open,
  (open) => {
    if (open) {
      amount.value = ''
      confirmedAmount.value = null
      reason.value = ''
      reasonReview.value = false
    }
  },
)

function compareAmount() {
  if (amountValue.value === null) return
  confirmedAmount.value = amountValue.value
}

function confirmCut() {
  emit('cutConfirmed')
}

function confirmDiscrepancyReport() {
  if (!reason.value.trim()) return
  emit('discrepancyReported', {
    branchName: props.branchName,
    declaredAmount: confirmedAmount.value ?? 0,
    theoreticalAmount: props.comparisonAmount,
    reason: reason.value.trim(),
  })
}
</script>

<template>
  <BaseModal
    :open="props.open"
    title="Corte de caja"
    subtitle="Ingresa el total que contaste en caja."
    :icon="Banknote"
    :loading="confirmedAmount !== null"
    :hide-close-button="confirmedAmount !== null"
    @close="emit('close')"
    @submit="compareAmount"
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
          :disabled="confirmedAmount !== null"
          class="w-full bg-transparent py-3 text-secondary-900 outline-none"
        />
      </div>
      <p class="mt-2 text-sm text-neutral-500">
        El total ficticio se mostrará después de comparar el importe.
      </p>
    </div>

    <div class="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800" role="status">
      {{
        props.emailTestMode
          ? 'Se enviará un correo marcado como PRUEBA con importes ficticios.'
          : props.emailEnabled
          ? 'Al confirmar, los datos del descuadre se enviarán a Operaciones por correo.'
          : 'Modo de prueba: se usa un total ficticio y no se enviará correo a Operaciones.'
      }}
    </div>

    <div
      v-if="confirmedAmount !== null && differenceInCents !== null"
      class="mt-5 rounded-xl border p-4"
      :class="withinTolerance ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'"
      aria-live="polite"
    >
      <h3 class="font-semibold text-secondary-900">Comparación</h3>
      <dl class="mt-3 space-y-2 text-sm text-secondary-700">
        <div class="flex justify-between gap-4">
          <dt>Importe contado</dt>
          <dd class="font-semibold">{{ formatCurrency(confirmedAmount) }}</dd>
        </div>
        <div class="flex justify-between gap-4">
          <dt>Total ficticio</dt>
          <dd class="font-semibold">{{ formatCurrency(props.comparisonAmount) }}</dd>
        </div>
        <div class="flex justify-between gap-4 border-t border-neutral-200 pt-2">
          <dt>Diferencia</dt>
          <dd class="font-semibold">{{ formatCurrency(differenceInCents / 100) }}</dd>
        </div>
      </dl>
      <p class="mt-3 text-sm font-semibold" :class="withinTolerance ? 'text-green-700' : 'text-red-700'">
        {{
          withinTolerance
            ? 'El descuadre está dentro del margen permitido de $5. Puedes confirmar el corte.'
            : 'El descuadre supera $5. Debes explicar el motivo para continuar.'
        }}
      </p>
    </div>

    <div v-if="confirmedAmount !== null && !withinTolerance && !reasonReview" class="mt-5">
      <label for="cash-cut-reason" class="mb-2 block text-sm font-semibold text-secondary-700">
        Motivo del descuadre
      </label>
      <textarea
        id="cash-cut-reason"
        v-model="reason"
        rows="3"
        maxlength="500"
        placeholder="Explica el motivo de la diferencia..."
        class="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm text-secondary-900 outline-none focus:border-primary-600"
      />
    </div>

    <div
      v-if="reasonReview"
      class="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
      role="status"
    >
      <h3 class="font-semibold">
        {{ props.emailEnabled ? 'Confirma el envío del reporte' : 'Revisa el reporte de prueba' }}
      </h3>
      <p class="mt-2">{{ reason.trim() }}</p>
    </div>

    <template #footer="{ close, submit }">
      <button
        v-if="confirmedAmount === null"
        type="button"
        class="rounded-xl border border-neutral-200 bg-white px-6 py-3 text-sm font-semibold text-secondary-700 transition-colors hover:bg-neutral-200 disabled:opacity-50"
        @click="close"
      >
        Cancelar
      </button>
      <button
        v-if="confirmedAmount === null"
        type="button"
        :disabled="amountValue === null"
        class="rounded-xl bg-primary-600 px-8 py-3 text-sm font-bold text-white shadow-md transition-colors hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-60"
        @click="submit"
      >
        Comparar importe
      </button>
      <button
        v-else-if="withinTolerance"
        type="button"
        :disabled="props.sending"
        class="rounded-xl bg-primary-600 px-8 py-3 text-sm font-bold text-white shadow-md transition-colors hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-60"
        @click="confirmCut"
      >
        Confirmar corte
      </button>
      <button
        v-else-if="!reasonReview"
        type="button"
        :disabled="!reason.trim() || props.sending"
        class="rounded-xl bg-red-600 px-8 py-3 text-sm font-bold text-white shadow-md transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
        @click="reasonReview = true"
      >
        Revisar reporte
      </button>
      <template v-else>
        <button
          type="button"
          :disabled="props.sending"
          class="rounded-xl border border-neutral-200 bg-white px-6 py-3 text-sm font-semibold text-secondary-700 transition-colors hover:bg-neutral-200"
          @click="reasonReview = false"
        >
          Editar motivo
        </button>
        <button
          type="button"
          :disabled="props.sending"
          class="rounded-xl bg-red-600 px-8 py-3 text-sm font-bold text-white shadow-md transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
          @click="confirmDiscrepancyReport"
        >
          {{
            props.emailEnabled
              ? props.sending ? 'Enviando correo…' : 'Confirmar envío'
              : 'Finalizar simulación'
          }}
        </button>
      </template>
    </template>
  </BaseModal>
</template>
