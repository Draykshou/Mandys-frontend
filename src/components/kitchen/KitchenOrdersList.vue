<script setup lang="ts">
import { ReceiptText } from 'lucide-vue-next'
import type { KitchenOrder } from '@/types/Kitchen'
import Comanda from './Comanda.vue';
import type { ToastTipo } from '@/types/Toast.ts';

const props = defineProps<{
  orders: KitchenOrder[]
  loading?: boolean
}>();

const emit = defineEmits<{
  (e: 'result', message: string, type: ToastTipo): void
}>();


const handleResult = (m: string, t: ToastTipo) => {
  emit('result', m, t);
}
</script>

<template>
  <!-- Estado de carga -->
  <div v-if="loading" class="flex flex-col items-center justify-center gap-3 px-6 py-16 text-neutral-500">
    <div class="h-9 w-9 animate-spin rounded-full border-4 border-neutral-200 border-t-primary-600" />
    <p class="text-body font-medium">Cargando comandas...</p>
  </div>

  <!-- Estado vacío -->
  <div v-else-if="orders.length === 0"
    class="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center text-neutral-500">
    <div class="flex h-14 w-14 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-400">
      <ReceiptText :size="28" />
    </div>
    <p class="text-body-lg font-semibold text-secondary-800">No hay comandas para mostrar</p>
    <p class="text-body text-neutral-500">
      Cuando se registren nuevas órdenes en esta sucursal aparecerán aquí.
    </p>
  </div>

  <!-- Cuadrícula de comandas -->
  <div v-else class="grid grid-cols-1 gap-5 p-6 md:grid-cols-2 xl:grid-cols-3">
    <Comanda v-for="order in orders" :key="order.id" :order @result="handleResult" />
  </div>
</template>
