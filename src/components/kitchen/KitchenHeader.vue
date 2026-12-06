<script setup lang="ts">
import type { Branch } from '@/types/catalogs/BranchesDtos'

const props = withDefaults(
  defineProps<{
    rolUsuario: string
    branches: Branch[]
    selectedBranchId: number | undefined
    selectedBranchName?: string
  }>(),
  {
    rolUsuario: '',
    selectedBranchId: undefined,
    selectedBranchName: '',
  },
)

const branchWrite = (): string => {
  if (props.selectedBranchName !== '') {
    return ': ' + String(props.selectedBranchName)
  }
  return ''
}

const emit = defineEmits<{
  'update:selectedBranchId': [value: number]
}>()
</script>

<template>
  <div class="mb-6 flex items-start justify-between">
    <div class="flex gap-8">
      <div>
        <h2 v-if="rolUsuario === 'Jefe Cocina'" class="text-title text-secondary-900">
          Cocina{{ branchWrite() }}
        </h2>
        <h2 v-else class="text-title text-secondary-900">Cocina</h2>
        <p class="mt-1 text-body text-neutral-600">
          Visualiza y da seguimiento a las comandas
        </p>
      </div>

      <div
        v-if="rolUsuario === 'Administrador'"
        class="mb-4 bg-neutral-50 p-4 rounded-xl w-100"
      >
        <label class="font-bold" for="branch">Sucursal: </label>

        <select
          id="branch"
          :value="props.selectedBranchId"
          @change="emit('update:selectedBranchId', Number(($event.target as HTMLSelectElement).value))"
          class="bg-neutral-100 rounded-xl p-2"
        >
          <option
            v-for="branch in branches"
            :key="branch.id"
            :value="branch.id"
          >
            {{ branch.name }}
          </option>
        </select>
      </div>
    </div>
  </div>
</template>
