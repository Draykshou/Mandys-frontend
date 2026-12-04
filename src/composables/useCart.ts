import { computed, readonly, ref } from 'vue'

export interface CartItem {
  id: string
  catalogId: number
  kind: 'combo' | 'dish' | 'product'
  name: string
  description?: string
  price: number
  tag: string
  imageUrl: string | null
}

interface CartEntry {
  item: CartItem
  quantity: number
}

const entries = ref<Record<string, CartEntry>>({})
const items = computed(() => Object.values(entries.value))
const quantities = computed(() =>
  Object.fromEntries(items.value.map(({ item, quantity }) => [item.id, quantity])),
)
const totalItems = computed(() =>
  items.value.reduce((total, { quantity }) => total + quantity, 0),
)
const totalPrice = computed(() =>
  items.value.reduce((total, { item, quantity }) => total + item.price * quantity, 0),
)

const addItem = (item: CartItem) => {
  const entry = entries.value[item.id]
  if (entry) {
    entry.quantity += 1
  } else {
    entries.value[item.id] = { item, quantity: 1 }
  }
}

const removeItem = (id: string) => {
  const entry = entries.value[id]
  if (!entry) return

  if (entry.quantity === 1) {
    delete entries.value[id]
  } else {
    entry.quantity -= 1
  }
}

const clearCart = () => {
  entries.value = {}
}

export default function useCart() {
  return {
    items: readonly(items),
    quantities: readonly(quantities),
    totalItems: readonly(totalItems),
    totalPrice: readonly(totalPrice),
    addItem,
    removeItem,
    clearCart,
  }
}
