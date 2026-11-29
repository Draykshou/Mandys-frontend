<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { isAxiosError } from 'axios'
import { ChefHat, Search, ShoppingBag, ShoppingCart, Utensils, Plus, Minus, LogIn, LogOut, X, Trash2, UserRound, History, Settings } from 'lucide-vue-next'
import { animate } from 'animejs'
import useAuth from '@/composables/useAuth'
import useActiveBranch from '@/composables/useActiveBranch'
import useCart, { type CartItem } from '@/composables/useCart'
import { useToast } from '@/composables/useToast'
import AppToast from '@/components/AppToast.vue'
import { getMenuCombos, getMenuDishes, getMenuProducts, type MenuProduct } from '@/service/MenuService'
import type { Combo } from '@/types/catalogs/CombosDtos'
import type { Dish } from '@/types/catalogs/DishesDtos'

definePage({
  meta: { public: true },
})

const combos = ref<CartItem[]>([])
const dishes = ref<CartItem[]>([])
const products = ref<CartItem[]>([])
const loading = ref(true)
const loadError = ref('')
const hasActiveBranch = computed(
  () => Number.isInteger(selectedBranchId.value) && (selectedBranchId.value ?? 0) > 0,
)
const colors = ['bg-primary-50', 'bg-tertiary-50', 'bg-secondary-50']
const { state: authState, logout } = useAuth()
const {
  branches,
  selectedBranchId,
  loadingBranches,
  branchLoadError,
  loadBranches,
  selectBranch,
} = useActiveBranch()
const {
  items: cartItems,
  quantities: cart,
  totalItems,
  totalPrice,
  addItem,
  removeItem,
  clearCart,
} = useCart()
const cartOpen = ref(false)
const cartClosing = ref(false)
const cartOverlay = ref<HTMLDivElement | null>(null)
const cartDrawer = ref<HTMLElement | null>(null)
const { state: toast, mostrar: mostrarToast, cerrar: cerrarToast } = useToast()
const accountMenuOpen = ref(false)

const logRequestError = (message: string, error: unknown) => {
  if (isAxiosError(error)) {
    const baseURL = error.config?.baseURL ?? ''
    const requestPath = error.config?.url ?? ''
    const url = `${baseURL.replace(/\/+$/, '')}/${requestPath.replace(/^\/+/, '')}`
    console.error(message, {
      status: error.response?.status ?? null,
      url,
      error,
    })
    return
  }

  console.error(message, error)
}

const toComboItem = (combo: Combo, index: number): CartItem => ({
  id: `combo-${combo.id}`,
  name: combo.name,
  description: 'Una combinación preparada para disfrutar más por menos.',
  price: combo.price,
  tag: 'Combo',
  color: colors[index % colors.length],
})

const toDishItem = (dish: Dish, index: number): CartItem => ({
  id: `dish-${dish.id}`,
  name: dish.name,
  description: 'Platillo preparado al momento con ingredientes frescos.',
  price: dish.price,
  tag: 'Platillo',
  color: colors[index % colors.length],
})

const toProductItem = (product: MenuProduct, index: number): CartItem => ({
  id: `product-${product.id}`,
  name: product.name || product.description,
  description: product.description,
  price: product.salePrice,
  tag: 'Producto',
  color: colors[index % colors.length],
})

const loadMenu = async () => {
  loadError.value = ''
  const branchId = selectedBranchId.value
  if (typeof branchId !== 'number' || !Number.isInteger(branchId) || branchId <= 0) {
    combos.value = []
    dishes.value = []
    products.value = []
    loading.value = false
    return
  }
  loading.value = true
  try {
    const [comboItems, dishItems, productItems] = await Promise.all([
      getMenuCombos(branchId),
      getMenuDishes(branchId),
      getMenuProducts(branchId),
    ])
    combos.value = comboItems.map(toComboItem)
    dishes.value = dishItems.map(toDishItem)
    products.value = productItems.map(toProductItem)
  } catch (error) {
    logRequestError('No se pudo cargar el menú:', error)
    combos.value = []
    dishes.value = []
    products.value = []
    loadError.value = 'No fue posible cargar el menú. Intenta nuevamente.'
  } finally {
    loading.value = false
  }
}

const initializeMenu = async () => {
  try {
    const preferredBranchId =
      authState.value.status === 'authenticated'
        ? authState.value.user.branchId ?? undefined
        : undefined
    await loadBranches(preferredBranchId)
  } catch (error) {
    logRequestError('No se pudieron cargar las sucursales:', error)
  }

  if (!branchLoadError.value && hasActiveBranch.value) {
    await loadMenu()
  } else {
    loading.value = false
  }
}

const handleBranchChange = async (event: Event) => {
  const value = (event.target as HTMLSelectElement).value
  const branchId = value ? Number(value) : null
  selectBranch(branchId)
  await loadMenu()
}

onMounted(initializeMenu)

const search = ref('')
const router = useRouter()

const filteredDishes = computed(() => {
  const term = search.value.toLowerCase().trim()
  return dishes.value.filter((dish) => {
    return !term || `${dish.name} ${dish.description}`.toLowerCase().includes(term)
  })
})

const addToCart = (id: string) => {
  const item = [...combos.value, ...dishes.value, ...products.value].find((candidate) => candidate.id === id)
  if (!item) return

  addItem(item)
  mostrarToast(`${item.name} agregado con éxito`)
}

const removeFromCart = (id: string) => {
  removeItem(id)
}

const signOut = async () => {
  accountMenuOpen.value = false
  await logout()
}

const goToLogin = () => {
  router.push('/login')
}

const goToAccountPage = (path: '/account' | '/orders/history') => {
  accountMenuOpen.value = false
  router.push(path)
}

const openCart = async () => {
  if (cartOpen.value) return
  cartClosing.value = false
  cartOpen.value = true
  await nextTick()

  if (cartOverlay.value && cartDrawer.value) {
    animate(cartOverlay.value, {
      opacity: [0, 1],
      duration: 220,
      ease: 'outQuad',
    })
    animate(cartDrawer.value, {
      translateX: ['100%', '0%'],
      duration: 360,
      ease: 'outCubic',
    })
  }
}

const closeCart = () => {
  if (!cartOpen.value || cartClosing.value) return
  cartClosing.value = true

  if (!cartOverlay.value || !cartDrawer.value) {
    cartOpen.value = false
    cartClosing.value = false
    return
  }

  animate(cartDrawer.value, {
    translateX: ['0%', '100%'],
    duration: 280,
    ease: 'inCubic',
    onComplete: () => {
      cartOpen.value = false
      cartClosing.value = false
    },
  })
  animate(cartOverlay.value, {
    opacity: [1, 0],
    duration: 220,
    ease: 'inQuad',
  })
}

const placeOrder = () => {
  if (!totalItems.value) return
  cartOpen.value = false
  router.push('/checkout')
}
</script>

<template>
  <main class="min-h-screen bg-neutral-100 pb-28 text-secondary-800">
    <header class="sticky top-0 z-20 border-b border-neutral-200 bg-neutral-50/95 backdrop-blur">
      <div class="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3 sm:flex-nowrap sm:gap-4 sm:px-8 sm:py-4">
        <img src="@/assets/mandys_text.svg" alt="Mandy's" class="h-9 w-28 shrink-0 object-contain object-left" />
        <div class="hidden items-center gap-2 text-xs text-secondary-500 lg:flex">
        </div>
        <label class="relative order-3 min-w-0 basis-full sm:order-none sm:ml-auto sm:w-full sm:basis-auto sm:max-w-xs">
          <Search :size="17" class="absolute left-3 top-1/2 -translate-y-1/2 text-secondary-400" />
          <input v-model="search" type="search" placeholder="Buscar en el menú" class="field-control field-control-ok h-10 pl-9 pr-3 text-xs" />
        </label>
        <div class="ml-auto flex shrink-0 items-center gap-2 sm:ml-0">
          <button v-if="authState.status !== 'authenticated'" type="button" class="flex items-center gap-2 rounded-xl bg-primary-600 px-3 py-2 text-xs font-bold text-white hover:bg-primary-700" @click="goToLogin">
            <LogIn :size="15" /> <span class="hidden sm:inline">Iniciar sesión</span><span class="sm:hidden">Acceder</span>
          </button>
          <template v-else>
            <div class="relative">
              <button
                type="button"
                class="flex min-w-14 flex-col items-center gap-1 rounded-xl px-2 py-1 text-secondary-700 transition-colors hover:bg-neutral-100"
                aria-label="Abrir menú de cuenta"
                :aria-expanded="accountMenuOpen"
                @click="accountMenuOpen = !accountMenuOpen"
              >
                <span class="flex h-9 w-9 items-center justify-center rounded-full border border-primary-200 bg-primary-50 text-primary-700">
                  <UserRound :size="20" />
                </span>
                <span class="max-w-24 truncate text-[11px] font-semibold">{{ authState.user?.firstName }}</span>
              </button>
              <div
                v-if="accountMenuOpen"
                class="absolute right-0 top-full z-30 mt-2 w-56 overflow-hidden rounded-2xl border border-neutral-200 bg-white py-2 shadow-xl"
              >
                <div class="border-b border-neutral-100 px-4 pb-3 pt-2">
                  <p class="truncate text-sm font-bold text-secondary-900">
                    {{ authState.user?.firstName }} {{ authState.user?.fatherLastName }}
                  </p>
                  <p class="truncate text-xs text-secondary-500">{{ authState.user?.email }}</p>
                </div>
                <button type="button" class="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-secondary-700 hover:bg-neutral-100" @click="goToAccountPage('/orders/history')">
                  <History :size="17" /> Historial de pedidos
                </button>
                <button type="button" class="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-secondary-700 hover:bg-neutral-100" @click="goToAccountPage('/account')">
                  <Settings :size="17" /> Mi cuenta
                </button>
                <div class="my-1 border-t border-neutral-100"></div>
                <button type="button" class="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-red-700 hover:bg-red-50" @click="signOut">
                  <LogOut :size="17" /> Cerrar sesión
                </button>
              </div>
            </div>
          </template>
          <button
            type="button"
            class="relative flex h-9 w-9 items-center justify-center rounded-full bg-primary-600 text-white transition-colors hover:bg-primary-700"
            aria-label="Abrir carrito"
            :aria-expanded="cartOpen"
            @click="openCart"
          >
            <ShoppingCart :size="16" />
            <span
              v-if="totalItems"
              class="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-secondary-900 px-1 text-[9px] font-bold text-white"
            >
              {{ totalItems }}
            </span>
          </button>
        </div>
      </div>
    </header>

    <AppToast
      :visible="toast.visible"
      :mensaje="toast.mensaje"
      :tipo="toast.tipo"
      :duracion="toast.duracion"
      @cerrar="cerrarToast"
    />

    <div class="mx-auto max-w-7xl px-4 py-8 sm:px-8">
      <div class="mb-6 flex flex-wrap items-center gap-3">
        <label for="active-branch" class="text-sm font-semibold text-secondary-700">Sucursal</label>
        <select
          id="active-branch"
          :value="selectedBranchId ?? ''"
          :disabled="loadingBranches || loading || branches.length === 0"
          class="field-control field-control-ok h-10 w-full max-w-xs px-3 text-sm"
          @change="handleBranchChange"
        >
          <option value="">{{ loadingBranches ? 'Cargando sucursales...' : 'Selecciona una sucursal' }}</option>
          <option v-for="branch in branches" :key="branch.id" :value="branch.id">
            {{ branch.name }}
          </option>
        </select>
        <span v-if="loadingBranches" class="text-sm text-secondary-500">Cargando sucursales...</span>
      </div>
      <div
        v-if="branchLoadError"
        class="mb-6 flex items-center justify-between gap-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        role="alert"
      >
        <span>{{ branchLoadError }}</span>
        <button type="button" class="font-bold underline" @click="initializeMenu">Reintentar</button>
      </div>
      <div v-if="loadError" class="mb-8 flex items-center justify-between gap-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
        <span>{{ loadError }}</span>
        <button type="button" class="font-bold underline" @click="loadMenu">Reintentar</button>
      </div>
      <div
        v-if="!loadingBranches && !branchLoadError && branches.length === 0"
        class="rounded-2xl border border-neutral-200 bg-neutral-50 p-10 text-center text-sm text-secondary-500"
      >
        No hay sucursales disponibles para mostrar el menú.
      </div>
      <div
        v-else-if="!loading && !branchLoadError && branches.length > 0 && !hasActiveBranch"
        class="rounded-2xl border border-neutral-200 bg-neutral-50 p-10 text-center text-sm text-secondary-500"
      >
        Selecciona una sucursal para consultar su menú.
      </div>
      <div v-if="loading" class="rounded-2xl border border-neutral-200 bg-neutral-50 p-10 text-center text-sm text-secondary-500">
        Cargando menú...
      </div>

      <template v-if="!loading && hasActiveBranch">
      <section class="mb-10">
        <div class="mb-5 flex items-end justify-between gap-4">
          <div>
            <p class="mb-1 text-xs font-bold uppercase tracking-[0.18em] text-primary-600">Elige tus favoritos</p>
            <h1 class="text-3xl font-bold tracking-tight text-secondary-900 sm:text-4xl">Combos</h1>
            <p class="mt-2 text-sm text-secondary-600">Paquetes preparados para disfrutar más por menos.</p>
          </div>
          <ShoppingBag :size="30" class="hidden text-primary-600 sm:block" />
        </div>
        <div v-if="combos.length" class="menu-carousel flex snap-x snap-mandatory gap-5 overflow-x-auto overscroll-x-contain pb-3 touch-pan-x" role="region" aria-label="Carrusel de combos">
          <article v-for="combo in combos" :key="combo.id" class="w-[85%] shrink-0 snap-start overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-50 shadow-sm transition hover:-translate-y-1 hover:shadow-lg sm:w-[45%] lg:w-[31%]">
            <div class="flex h-36 items-center justify-center" :class="combo.color">
              <img src="@/assets/mandys_icon.png" :alt="combo.name" class="h-24 w-24 object-contain opacity-90" />
            </div>
            <div class="p-5">
              <span class="rounded-full bg-primary-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-primary-700">{{ combo.tag }}</span>
              <h2 class="mt-3 text-lg font-bold text-secondary-900">{{ combo.name }}</h2>
              <p class="mt-1 min-h-10 text-xs leading-relaxed text-secondary-600">{{ combo.description }}</p>
              <div class="mt-5 flex items-center justify-between">
                <strong class="text-xl text-primary-700">${{ combo.price }} <small class="text-xs font-medium">MXN</small></strong>
                <button type="button" class="rounded-xl bg-primary-600 p-2.5 text-white hover:bg-primary-700" :aria-label="`Agregar ${combo.name}`" @click="addToCart(combo.id)"><Plus :size="19" /></button>
              </div>
            </div>
          </article>
        </div>
      </section>

      <section>
        <div class="mb-5 flex items-end justify-between gap-4">
          <div>
            <p class="mb-1 text-xs font-bold uppercase tracking-[0.18em] text-primary-600">Sabor hecho en casa</p>
            <h2 class="text-3xl font-bold tracking-tight text-secondary-900">Platillos</h2>
          </div>
          <Utensils :size="30" class="hidden text-primary-600 sm:block" />
        </div>
        <div v-if="filteredDishes.length" class="menu-carousel flex snap-x snap-mandatory gap-5 overflow-x-auto overscroll-x-contain pb-3 touch-pan-x" role="region" aria-label="Carrusel de platillos">
          <article v-for="dish in filteredDishes" :key="dish.id" class="w-[85%] shrink-0 snap-start overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-50 shadow-sm sm:w-[45%] lg:w-[23%]">
            <div class="flex h-32 items-center justify-center" :class="dish.color">
              <ChefHat :size="52" class="text-primary-600/70" />
            </div>
            <div class="p-4">
              <span class="text-[10px] font-bold uppercase tracking-wide text-primary-600">{{ dish.tag }}</span>
              <h3 class="mt-2 font-bold text-secondary-900">{{ dish.name }}</h3>
              <p class="mt-1 min-h-10 text-xs leading-relaxed text-secondary-600">{{ dish.description }}</p>
              <div class="mt-4 flex items-center justify-between">
                <strong class="text-lg text-primary-700">${{ dish.price }} <small class="text-[10px] font-medium">MXN</small></strong>
                <button type="button" class="rounded-xl bg-primary-600 p-2 text-white hover:bg-primary-700" :aria-label="`Agregar ${dish.name}`" @click="addToCart(dish.id)"><Plus :size="17" /></button>
              </div>
              <div v-if="cart[dish.id]" class="mt-3 flex items-center justify-between rounded-lg bg-neutral-100 px-2 py-1 text-xs">
                <button type="button" aria-label="Quitar unidad" @click="removeFromCart(dish.id)"><Minus :size="14" /></button>
                <span>{{ cart[dish.id] }} en tu pedido</span>
                <button type="button" aria-label="Agregar unidad" @click="addToCart(dish.id)"><Plus :size="14" /></button>
              </div>
            </div>
          </article>
        </div>
        <p v-else class="rounded-2xl border border-dashed border-neutral-300 p-10 text-center text-sm text-secondary-500">No encontramos platillos con esa búsqueda.</p>
      </section>

      <section v-if="products.length" class="mt-10">
        <div class="mb-5 flex items-end justify-between gap-4">
          <div>
            <p class="mb-1 text-xs font-bold uppercase tracking-[0.18em] text-primary-600">Para complementar</p>
            <h2 class="text-3xl font-bold tracking-tight text-secondary-900">Productos</h2>
          </div>
          <ShoppingBag :size="30" class="hidden text-primary-600 sm:block" />
        </div>
        <div class="menu-carousel flex snap-x snap-mandatory gap-5 overflow-x-auto overscroll-x-contain pb-3 touch-pan-x" role="region" aria-label="Carrusel de productos">
          <article v-for="product in products" :key="product.id" class="w-[85%] shrink-0 snap-start overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-50 shadow-sm sm:w-[45%] lg:w-[23%]">
            <div class="flex h-32 items-center justify-center" :class="product.color">
              <ShoppingBag :size="52" class="text-primary-600/70" />
            </div>
            <div class="p-4">
              <span class="text-[10px] font-bold uppercase tracking-wide text-primary-600">{{ product.tag }}</span>
              <h3 class="mt-2 font-bold text-secondary-900">{{ product.name }}</h3>
              <p class="mt-1 min-h-10 text-xs leading-relaxed text-secondary-600">{{ product.description }}</p>
              <div class="mt-4 flex items-center justify-between">
                <strong class="text-lg text-primary-700">${{ product.price }} <small class="text-[10px] font-medium">MXN</small></strong>
                <button type="button" class="rounded-xl bg-primary-600 p-2 text-white hover:bg-primary-700" :aria-label="`Agregar ${product.name}`" @click="addToCart(product.id)"><Plus :size="17" /></button>
              </div>
              <div v-if="cart[product.id]" class="mt-3 flex items-center justify-between rounded-lg bg-neutral-100 px-2 py-1 text-xs">
                <button type="button" aria-label="Quitar unidad" @click="removeFromCart(product.id)"><Minus :size="14" /></button>
                <span>{{ cart[product.id] }} en tu pedido</span>
                <button type="button" aria-label="Agregar unidad" @click="addToCart(product.id)"><Plus :size="14" /></button>
              </div>
            </div>
          </article>
        </div>
      </section>
      </template>
    </div>

    <div v-if="cartOpen" ref="cartOverlay" class="fixed inset-0 z-40 bg-secondary-900/40">
      <button
        type="button"
        class="absolute inset-0"
        aria-label="Cerrar carrito"
        :disabled="cartClosing"
        @click="closeCart"
      ></button>
      <aside ref="cartDrawer" class="absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-neutral-50 shadow-2xl">
        <div class="flex items-center justify-between border-b border-neutral-200 px-5 py-4">
          <div>
            <h2 class="text-lg font-bold text-secondary-900">Tu carrito</h2>
            <p class="text-xs text-secondary-500">{{ totalItems }} {{ totalItems === 1 ? 'producto' : 'productos' }}</p>
          </div>
          <button type="button" class="rounded-full p-2 text-secondary-600 hover:bg-neutral-100" aria-label="Cerrar carrito" :disabled="cartClosing" @click="closeCart">
            <X :size="20" />
          </button>
        </div>
        <div v-if="cartItems.length" class="flex-1 space-y-3 overflow-y-auto p-5">
          <div v-for="{ item, quantity } in cartItems" :key="item.id" class="flex items-center gap-3 rounded-xl border border-neutral-200 bg-white p-3">
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-semibold text-secondary-900">{{ item.name }}</p>
              <p class="text-xs text-secondary-500">${{ item.price.toFixed(2) }} MXN · {{ quantity }} en el carrito</p>
            </div>
            <button type="button" class="rounded-lg p-2 text-primary-700 hover:bg-primary-50" :aria-label="`Quitar ${item.name}`" @click="removeFromCart(item.id)">
              <Trash2 :size="17" />
            </button>
          </div>
        </div>
        <div v-else class="flex flex-1 items-center justify-center p-8 text-center text-sm text-secondary-500">
          Tu carrito está vacío.
        </div>
        <div class="space-y-3 border-t border-neutral-200 p-5">
          <div class="flex justify-between text-sm font-bold text-secondary-900">
            <span>Total</span>
            <span>${{ totalPrice.toFixed(2) }} MXN</span>
          </div>
          <button v-if="cartItems.length" type="button" class="w-full rounded-xl border border-neutral-200 px-4 py-2.5 text-sm font-semibold text-secondary-700 hover:bg-neutral-100" @click="clearCart">
            Vaciar carrito
          </button>
          <button
            type="button"
            :disabled="!totalItems"
            class="w-full rounded-xl bg-primary-600 px-4 py-3 text-sm font-bold text-white hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
            @click="placeOrder"
          >
            Continuar
          </button>
        </div>
      </aside>
    </div>
  </main>
</template>

<style scoped>
.menu-carousel {
  scrollbar-width: none;
}

.menu-carousel::-webkit-scrollbar {
  display: none;
}
</style>
