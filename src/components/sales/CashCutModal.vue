<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Banknote } from 'lucide-vue-next'
import BaseModal from '@/components/ui/BaseModal.vue'
import type { CashRegisterReconciliation } from '@/types/CashRegisterReconciliationDtos'

const props = withDefaults(
  defineProps<{
    open: boolean
    reconciliation: CashRegisterReconciliation | null
    branchName: string
    sending?: boolean
    emailEnabled?: boolean
    reasonSaved?: boolean
  }>(),
  {
    sending: false,
    emailEnabled: false,
    reasonSaved: false,
  },
)

const emit = defineEmits<{
  close: []
  cutConfirmed: [countedAmount: number]
  cutCompleted: []
  discrepancyReported: [report: {
    branchName: string
    declaredAmount: number
    theoreticalAmount: number
    reason: string
  }]
}>()

const amount = ref('')
const reason = ref('')
const reasonReview = ref(false)
const cantidadApertura = 200
const amountValue = computed(() => {
  const normalizedAmount = amount.value.trim().replace(',', '.')
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalizedAmount)) return null
  const parsedAmount = Number(normalizedAmount)
  return Number.isFinite(parsedAmount) ? parsedAmount : null
})
const differenceInCents = computed(() =>
  props.reconciliation === null
    ? null
    : Math.round(props.reconciliation.discrepancy * 100),
)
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
      reason.value = ''
      reasonReview.value = false
    }
  },
)

watch(
  () => props.reconciliation,
  (value) => {
    if (value) reasonReview.value = false
  },
)

function compareAmount() {
  if (amountValue.value === null) return
  emit('cutConfirmed', amountValue.value)
}

function confirmDiscrepancyReport() {
  if (!reason.value.trim() || !props.reconciliation) return
  emit('discrepancyReported', {
    branchName: props.branchName,
    declaredAmount: props.reconciliation.countedAmount,
    theoreticalAmount: props.reconciliation.expectedAmount,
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
    :loading="props.sending || props.reconciliation !== null"
    :hide-close-button="props.reconciliation !== null || props.sending"
    @close="emit('close')"
    @submit="compareAmount"
  >
    <div v-if="props.reconciliation === null">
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
          :disabled="props.sending"
          class="w-full bg-transparent py-3 text-secondary-900 outline-none"
        />
      </div>
      <p class="mt-2 text-sm text-neutral-500">
        El importe esperado se calculará en el servidor con las ventas pendientes de esta caja.
      </p>
    </div>

    <div
      v-if="props.reconciliation"
      class="mt-5 rounded-xl border p-4"
      :class="withinTolerance ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'"
      aria-live="polite"
    >
      <h3 class="font-semibold text-secondary-900">Comparación del corte</h3>
      <dl class="mt-3 space-y-2 text-sm text-secondary-700">
        <div class="flex justify-between gap-4">
          <dt>Importe contado</dt>
          <dd class="font-semibold">{{ formatCurrency(props.reconciliation.countedAmount) }}</dd>
        </div>
        <div class="flex justify-between gap-4">
          <dt>Cantidad establecida para Apertura</dt>
          <dd class="font-semibold">{{ formatCurrency(cantidadApertura) }}</dd>
        </div>
        <div class="flex justify-between gap-4">
          <dt>Total estimado</dt>
          <dd class="font-semibold">{{ formatCurrency(props.reconciliation.expectedAmount) }}</dd>
        </div>
        <div class="flex justify-between gap-4 border-t border-neutral-200 pt-2">
          <dt>Diferencia</dt>
          <dd class="font-semibold">{{ formatCurrency(props.reconciliation.discrepancy) }}</dd>
        </div>
      </dl>
      <p class="mt-3 text-sm font-semibold" :class="withinTolerance ? 'text-green-700' : 'text-red-700'">
        {{
          withinTolerance
            ? 'El descuadre está dentro del margen permitido de $5.'
            : 'El descuadre supera $5. Debes explicar el motivo para continuar.'
        }}
      </p>
    </div>

    <div v-if="props.reconciliation && !withinTolerance && !reasonReview" class="mt-5">
      <label for="cash-cut-reason" class="mb-2 block text-sm font-semibold text-secondary-700">
        Motivo del descuadre
      </label>
      <textarea
        id="cash-cut-reason"
        v-model="reason"
        rows="3"
        maxlength="500"
        placeholder="Explica el motivo de la diferencia..."
        :disabled="props.reasonSaved || props.sending"
        class="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm text-secondary-900 outline-none focus:border-primary-600"
      />
    </div>

    <div
      v-if="reasonReview"
      class="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
      role="status"
    >
      <h3 class="font-semibold">
        {{ props.reasonSaved ? 'Motivo guardado' : 'Confirma el reporte de descuadre' }}
      </h3>
      <p class="mt-2">{{ reason.trim() }}</p>
      <p v-if="!props.emailEnabled" class="mt-2">
        EmailJS no está configurado. Se guardará el motivo, pero no se enviará el correo.
      </p>
    </div>

    <template #footer="{ close }">
      <button
        v-if="props.reconciliation === null"
        type="button"
        class="rounded-xl border border-neutral-200 bg-white px-6 py-3 text-sm font-semibold text-secondary-700 transition-colors hover:bg-neutral-200 disabled:opacity-50"
        :disabled="props.sending"
        @click="close"
      >
        Cancelar
      </button>
      <button
        v-if="props.reconciliation === null"
        type="button"
        :disabled="amountValue === null || props.sending"
        class="rounded-xl bg-primary-600 px-8 py-3 text-sm font-bold text-white shadow-md transition-colors hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-60"
        @click="compareAmount"
      >
        {{ props.sending ? 'Calculando…' : 'Comparar importe' }}
      </button>
      <button
        v-else-if="withinTolerance"
        type="button"
        :disabled="props.sending"
        class="rounded-xl bg-primary-600 px-8 py-3 text-sm font-bold text-white shadow-md transition-colors hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-60"
        @click="emit('cutCompleted')"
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
          v-if="!props.reasonSaved"
          type="button"
          :disabled="props.sending"
          class="rounded-xl border border-neutral-200 bg-white px-6 py-3 text-sm font-semibold text-secondary-700 transition-colors hover:bg-neutral-200"
          @click="reasonReview = false"
        >
          Editar motivo
        </button>
        <button
          type="button"
          :disabled="props.sending || (!props.reasonSaved && !reason.trim())"
          class="rounded-xl bg-red-600 px-8 py-3 text-sm font-bold text-white shadow-md transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
          @click="confirmDiscrepancyReport"
        >
          {{
            props.sending
              ? props.reasonSaved ? 'Enviando correo…' : 'Guardando motivo…'
              : props.reasonSaved ? 'Reintentar envío' : props.emailEnabled ? 'Confirmar envío' : 'Guardar motivo'
          }}
        </button>
      </template>
    </template>
  </BaseModal>
</template>
