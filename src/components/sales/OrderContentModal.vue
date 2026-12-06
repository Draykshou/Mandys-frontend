<script setup lang="ts">
import { computed } from 'vue'
import { ShoppingBag } from 'lucide-vue-next'
import BaseModal from '@/components/ui/BaseModal.vue'
import type { Order } from '@/types/OrdersDtos'

const props = defineProps<{
  open: boolean
  order: Pick<Order, 'products' | 'dishes' | 'combos'> | null
}>()

const emit = defineEmits<{
  close: []
}>()

const items = computed(() => [
  ...(props.order?.products ?? []).map(item => ({
    key: `product-${item.productId}`,
    type: 'Producto',
    name: item.name,
    quantity: item.quantity,
    price: item.subtotal,
  })),
  ...(props.order?.dishes ?? []).map(item => ({
    key: `dish-${item.dishId}`,
    type: 'Platillo',
    name: item.name,
    quantity: item.quantity,
    price: item.subtotal,
  })),
  ...(props.order?.combos ?? []).map(item => ({
    key: `combo-${item.comboId}`,
    type: 'Combo',
    name: item.name,
    quantity: item.quantity,
    price: item.subtotal,
  })),
])

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(value)
</script>

<template>
  <BaseModal
    :open="props.open"
    title="Contenido de la venta"
    subtitle="Productos, platillos y combos incluidos"
    :icon="ShoppingBag"
    @close="emit('close')"
  >
    <ul v-if="items.length" class="divide-y divide-neutral-200">
      <li
        v-for="item in items"
        :key="item.key"
        class="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0"
      >
        <div class="min-w-0">
          <p class="truncate font-semibold text-secondary-900">{{ item.name }}</p>
          <p class="mt-1 text-sm text-neutral-500">
            {{ item.type }} · Cantidad: {{ item.quantity }}
          </p>
        </div>
        <p class="shrink-0 font-semibold text-secondary-800">{{ formatCurrency(item.price) }}</p>
      </li>
    </ul>

    <p v-else class="py-8 text-center text-sm text-neutral-500">
      Esta venta no tiene productos, platillos ni combos.
    </p>

    <template #footer="{ close }">
      <span />
      <button
        type="button"
        class="rounded-xl bg-primary-600 px-8 py-3 text-sm font-bold text-white transition-colors hover:bg-primary-700"
        @click="close"
      >
        Cerrar
      </button>
    </template>
  </BaseModal>
</template>
