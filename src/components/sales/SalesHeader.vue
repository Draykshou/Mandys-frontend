<script setup lang="ts">
import { Banknote } from 'lucide-vue-next'
import type { Branch } from '@/types/catalogs/BranchesDtos'
import type { CashRegister } from '@/types/CashRegisterDtos'

const props = withDefaults(
  defineProps<{
    rolUsuario: string
    branches: Branch[]
    selectedBranchId: number | undefined
    selectedBranchName?: string
    cashRegisters?: CashRegister[]
    selectedCashRegisterId?: number | 'all'
    cashCutDisabled?: boolean
    showCashCut?: boolean
    cashRegisterSelectorDisabled?: boolean
  }>(),
  {
    rolUsuario: '',
    selectedBranchId: undefined,
    selectedBranchName: '',
    cashRegisters: () => [],
    selectedCashRegisterId: undefined,
    cashCutDisabled: false,
    showCashCut: true,
    cashRegisterSelectorDisabled: false,
  },
)

const emit = defineEmits<{
  cashCut: []
  'update:selectedBranchId': [value: number]
  'update:selectedCashRegisterId': [value: number | 'all']
}>()
</script>

<template>
  <div class="mb-6 flex items-start justify-between">
    <div class="flex gap-8">
      <div>
        <h2 class="text-title text-secondary-900">Gestión de ventas</h2>
        <p class="mt-1 text-body text-neutral-600">Consulta las ventas de la sucursal</p>
      </div>
      <div
        v-if="props.rolUsuario === 'Gerente de Operaciones' || props.rolUsuario === 'Administrador'"
        class="mb-4 w-100 rounded-xl bg-neutral-50 p-4"
      >
        <label class="font-bold" for="branch">Sucursal: </label>

        <select
          id="branch"
          :value="props.selectedBranchId"
          class="rounded-xl bg-neutral-100 p-2"
          @change="emit('update:selectedBranchId', Number(($event.target as HTMLSelectElement).value))"
        >
          <option v-for="branch in props.branches" :key="branch.id" :value="branch.id">
            {{ branch.name }}
          </option>
        </select>
      </div>
      <div v-if="props.cashRegisters.length" class="mb-4 rounded-xl bg-neutral-50 p-4">
        <label class="font-bold" for="cash-register">Caja: </label>
        <select
          id="cash-register"
          :value="props.selectedCashRegisterId"
          :disabled="props.cashRegisterSelectorDisabled"
          class="rounded-xl bg-neutral-100 p-2"
          @change="
            emit(
              'update:selectedCashRegisterId',
              ($event.target as HTMLSelectElement).value === 'all'
                ? 'all'
                : Number(($event.target as HTMLSelectElement).value),
            )
          "
        >
          <option value="all">Todas</option>
          <option v-for="register in props.cashRegisters" :key="register.id" :value="register.id">
            {{ register.fullName }}
          </option>
        </select>
      </div>
    </div>

    <button
      v-if="props.showCashCut && props.rolUsuario === 'Gerente Sucursal'"
      type="button"
      :disabled="props.cashCutDisabled"
      class="group flex w-40 flex-row items-center justify-center gap-2 rounded-xl bg-primary-600 p-2 text-xl text-neutral-50 shadow-sm transition-all duration-300 hover:border hover:border-primary-600 hover:bg-neutral-50 hover:text-primary-600 hover:shadow-md active:border-primary-700 active:bg-primary-200 active:text-primary-700 active:shadow-md disabled:cursor-not-allowed disabled:opacity-50"
      @click="emit('cashCut')"
    >
      <Banknote
        :size="20"
        class="text-neutral-50 transition-colors duration-300 group-hover:text-primary-600 group-active:text-primary-700"
      />
      Corte de caja
    </button>
  </div>
</template>
