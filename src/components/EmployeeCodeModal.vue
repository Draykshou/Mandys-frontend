<script setup lang="ts">
import { ref, watch } from 'vue'
import { IdCard, Loader2 } from 'lucide-vue-next'
import BaseModal from '@/components/ui/BaseModal.vue'
import { getEmployeeDiscountCode } from '@/service/EmployeesService'
import { mensajeDeError } from '@/utils/apiError'

const props = defineProps<{
  open: boolean
}>()

const emit = defineEmits<{
  close: []
}>()

const code = ref('')
const loading = ref(false)
const error = ref('')

async function cargarCodigo() {
  loading.value = true
  error.value = ''
  code.value = ''

  try {
    const response = await getEmployeeDiscountCode()
    code.value = response.code
  } catch (err) {
    console.error('No se pudo cargar el código de empleado:', err)
    error.value = mensajeDeError(err, 'No se pudo obtener el código de empleado.')
  } finally {
    loading.value = false
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) void cargarCodigo()
  },
)
</script>

<template>
  <BaseModal
    :open="open"
    title="Código Empleado"
    :icon="IdCard"
    size="sm"
    :error="error"
    @close="emit('close')"
  >
    <div v-if="loading" class="flex items-center justify-center py-6 text-secondary-500">
      <Loader2 :size="24" class="animate-spin" />
    </div>

    <div
      v-else-if="code"
      class="flex items-center justify-center rounded-2xl border border-neutral-200 bg-neutral-100 px-6 py-5"
    >
      <span class="select-all font-mono text-2xl font-bold tracking-widest text-secondary-900">
        {{ code }}
      </span>
    </div>

    <template #footer="{ close }">
      <button
        type="button"
        class="ml-auto rounded-xl border border-neutral-200 bg-white px-6 py-3 text-sm font-semibold text-secondary-700 transition-colors hover:bg-neutral-200"
        @click="close"
      >
        Cerrar
      </button>
    </template>
  </BaseModal>
</template>
