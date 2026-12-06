<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { isAxiosError } from 'axios'
import { ChevronLeft, ChevronRight, Search, ShoppingCart, Plus, Minus, LogIn, LogOut, X, Trash2, UserRound, History, Settings } from 'lucide-vue-next'
import { animate } from 'animejs'
import useAuth from '@/composables/useAuth'
import useActiveBranch from '@/composables/useActiveBranch'
import useCart, { type CartItem } from '@/composables/useCart'
import { useToast } from '@/composables/useToast'
import AppToast from '@/components/AppToast.vue'
import {
  getMenuItemsCombos,
  getMenuItemsDishes,
  getMenuItemsProducts,
  type MenuCombo,
  type MenuDish,
  type MenuProduct,
} from '@/service/MenuService'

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
const comboCarousel = ref<HTMLDivElement | null>(null)
const dishCarousel = ref<HTMLDivElement | null>(null)
const productCarousel = ref<HTMLDivElement | null>(null)

const scrollCarousel = (carousel: HTMLDivElement | null, direction: -1 | 1) => {
  if (!carousel) return

  const firstCard = carousel.firstElementChild
  const cardWidth = firstCard instanceof HTMLElement
    ? firstCard.getBoundingClientRect().width
    : carousel.clientWidth * 0.8
  const gap = Number.parseFloat(window.getComputedStyle(carousel).columnGap) || 0

  carousel.scrollBy({
    left: direction * (cardWidth + gap),
    behavior: 'smooth',
  })
}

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

const firstImageUrl = (imageUrls: Array<string | null | undefined>): string | null =>
  imageUrls.find((imageUrl): imageUrl is string => Boolean(imageUrl)) ?? null

const toComboItem = (
  combo: MenuCombo,
  dishesById: Map<number, MenuDish>,
  productsById: Map<number, MenuProduct>,
): CartItem => ({
  id: `combo-${combo.id}`,
  catalogId: combo.id,
  kind: 'combo',
  name: combo.name,
  description: [
    ...combo.dishes.map(({ name, quantity }) => `${quantity} ${name}`),
    ...combo.products.map(({ name, quantity }) => `${quantity} ${name}`),
  ].join(' · '),
  price: combo.price,
  tag: 'Combo',
  imageUrl: combo.imageUrl
    ?? firstImageUrl(combo.dishes.map(({ id }) => dishesById.get(id)?.imageUrl))
    ?? firstImageUrl(combo.products.map(({ id }) => productsById.get(id)?.imageUrl)),
})

const toDishItem = (dish: MenuDish): CartItem => ({
  id: `dish-${dish.id}`,
  catalogId: dish.id,
  kind: 'dish',
  name: dish.name,
  price: dish.price,
  tag: 'Platillo',
  imageUrl: dish.imageUrl,
})

const toProductItem = (product: MenuProduct): CartItem => ({
  id: `product-${product.id}`,
  catalogId: product.id,
  kind: 'product',
  name: product.name,
  description: product.description,
  price: product.price,
  tag: 'Producto',
  imageUrl: product.imageUrl,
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
      getMenuItemsCombos(branchId),
      getMenuItemsDishes(branchId),
      getMenuItemsProducts(branchId),
    ])
    const dishesById = new Map(dishItems.map((dish) => [dish.id, dish]))
    const productsById = new Map(productItems.map((product) => [product.id, product]))
    combos.value = comboItems.map((combo) => toComboItem(combo, dishesById, productsById))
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
    return !term || `${dish.name} ${dish.description ?? ''}`.toLowerCase().includes(term)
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
      <div class="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-3 py-3 sm:flex-nowrap sm:gap-4 sm:px-8 sm:py-4">
        <img src="@/assets/mandys_text.svg" alt="Mandy's" class="h-9 w-28 shrink-0 object-contain object-left" />
        <div class="hidden items-center gap-2 text-xs text-secondary-500 lg:flex">
        </div>
        <label class="relative order-3 min-w-0 basis-full sm:order-none sm:ml-auto sm:w-full sm:basis-auto sm:max-w-xs">
          <Search :size="17" class="absolute left-3 top-1/2 -translate-y-1/2 text-secondary-400" />
          <input v-model="search" type="search" placeholder="Buscar en el menú" class="field-control field-control-ok h-10 pl-9 pr-3 text-xs" />
        </label>
        <div class="ml-auto flex shrink-0 items-center gap-2 sm:ml-0">
          <button v-if="authState.status !== 'authenticated'" type="button" class="palette-outline flex items-center gap-2 rounded-xl bg-primary-600 px-3 py-2 text-xs font-bold text-white hover:bg-primary-700" @click="goToLogin">
            <LogIn :size="15" /> <span class="hidden sm:inline">Iniciar sesión</span><span class="sm:hidden">Acceder</span>
          </button>
          <template v-else>
            <div class="relative">
              <button
                type="button"
                class="palette-outline flex min-w-14 flex-col items-center gap-1 rounded-xl px-2 py-1 text-secondary-700 transition-colors hover:bg-neutral-100"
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
                <button type="button" class="flex w-full items-center gap-3 border-b border-neutral-200 px-4 py-3 text-left text-sm text-secondary-700 hover:bg-neutral-100" @click="goToAccountPage('/orders/history')">
                  <History :size="17" /> Historial de pedidos
                </button>
                <button type="button" class="flex w-full items-center gap-3 border-b border-neutral-200 px-4 py-3 text-left text-sm text-secondary-700 hover:bg-neutral-100" @click="goToAccountPage('/account')">
                  <Settings :size="17" /> Mi cuenta
                </button>
                <button type="button" class="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-red-700 hover:bg-red-50" @click="signOut">
                  <LogOut :size="17" /> Cerrar sesión
                </button>
              </div>
            </div>
          </template>
          <button
            type="button"
            class="palette-outline relative flex h-9 w-9 items-center justify-center rounded-full bg-primary-600 text-white transition-colors hover:bg-primary-700"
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

    <div class="mx-auto max-w-7xl px-3 py-6 sm:px-8 sm:py-8">
      <div class="mb-6 flex flex-wrap items-center gap-3">
        <label for="active-branch" class="text-sm font-semibold text-secondary-700">Sucursal</label>
        <select
          id="active-branch"
          :value="selectedBranchId ?? ''"
          :disabled="loadingBranches || loading || branches.length === 0"
          class="field-control field-control-ok h-10 w-full max-w-xs rounded-none bg-white px-3 text-sm text-secondary-900"
          @change="handleBranchChange"
        >
          <option value="" disabled hidden>{{ loadingBranches ? 'Cargando sucursales...' : 'Selecciona una sucursal' }}</option>
          <option v-for="branch in branches" :key="branch.id" :value="branch.id" class="bg-white text-secondary-900">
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
        <button type="button" class="palette-outline rounded-lg px-3 py-1.5 font-bold text-primary-700 hover:bg-primary-50" @click="initializeMenu">Reintentar</button>
      </div>
      <div v-if="loadError" class="mb-8 flex items-center justify-between gap-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
        <span>{{ loadError }}</span>
        <button type="button" class="palette-outline rounded-lg px-3 py-1.5 font-bold text-primary-700 hover:bg-primary-50" @click="loadMenu">Reintentar</button>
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
          <div v-if="combos.length > 1" class="hidden items-center gap-2 md:flex">
            <button type="button" class="carousel-control" aria-label="Desplazar combos a la izquierda" @click="scrollCarousel(comboCarousel, -1)">
              <ChevronLeft :size="17" /> <span>Anterior</span>
            </button>
            <button type="button" class="carousel-control" aria-label="Desplazar combos a la derecha" @click="scrollCarousel(comboCarousel, 1)">
              <span>Siguiente</span> <ChevronRight :size="17" />
            </button>
          </div>
        </div>
        <div v-if="combos.length" ref="comboCarousel" class="menu-carousel flex snap-x snap-mandatory gap-5 overflow-x-auto overscroll-x-contain pb-3 touch-pan-x" role="region" aria-label="Carrusel de combos">
          <article v-for="(combo, index) in combos" :key="combo.id" :style="{ animationDelay: `${Math.min(index * 35, 280)}ms` }" class="menu-card w-[85%] shrink-0 snap-start overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-50 shadow-sm transition duration-300 ease-out hover:-translate-y-1 hover:shadow-lg sm:w-[45%] lg:w-[31%]">
            <div class="flex h-36 items-center justify-center bg-neutral-100">
              <img v-if="combo.imageUrl" :src="combo.imageUrl" :alt="combo.name" class="h-full w-full object-cover" loading="lazy" />
            </div>
            <div class="p-5">
              <span class="rounded-full bg-primary-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-primary-700">{{ combo.tag }}</span>
              <h2 class="mt-3 text-lg font-bold text-secondary-900">{{ combo.name }}</h2>
              <p v-if="combo.description" class="mt-1 min-h-10 text-xs leading-relaxed text-secondary-600">{{ combo.description }}</p>
              <div class="mt-5 flex items-center justify-between">
                <strong class="text-xl text-primary-700">${{ combo.price }} <small class="text-xs font-medium">MXN</small></strong>
                <button type="button" class="palette-outline rounded-xl bg-primary-600 p-2.5 text-white hover:bg-primary-700" :aria-label="`Agregar ${combo.name}`" @click="addToCart(combo.id)"><Plus :size="19" /></button>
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
          <div v-if="filteredDishes.length > 1" class="hidden items-center gap-2 md:flex">
            <button type="button" class="carousel-control" aria-label="Desplazar platillos a la izquierda" @click="scrollCarousel(dishCarousel, -1)">
              <ChevronLeft :size="17" /> <span>Anterior</span>
            </button>
            <button type="button" class="carousel-control" aria-label="Desplazar platillos a la derecha" @click="scrollCarousel(dishCarousel, 1)">
              <span>Siguiente</span> <ChevronRight :size="17" />
            </button>
          </div>
        </div>
        <div v-if="filteredDishes.length" ref="dishCarousel" class="menu-carousel flex snap-x snap-mandatory gap-5 overflow-x-auto overscroll-x-contain pb-3 touch-pan-x" role="region" aria-label="Carrusel de platillos">
          <article v-for="(dish, index) in filteredDishes" :key="dish.id" :style="{ animationDelay: `${Math.min(index * 35, 280)}ms` }" class="menu-card w-[85%] shrink-0 snap-start overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-50 shadow-sm transition duration-300 ease-out hover:-translate-y-1 hover:shadow-lg sm:w-[45%] lg:w-[23%]">
            <div class="flex h-32 items-center justify-center bg-neutral-100">
              <img v-if="dish.imageUrl" :src="dish.imageUrl" :alt="dish.name" class="h-full w-full object-cover" loading="lazy" />
            </div>
            <div class="p-4">
              <span class="text-[10px] font-bold uppercase tracking-wide text-primary-600">{{ dish.tag }}</span>
              <h3 class="mt-2 font-bold text-secondary-900">{{ dish.name }}</h3>
              <p v-if="dish.description" class="mt-1 min-h-10 text-xs leading-relaxed text-secondary-600">{{ dish.description }}</p>
              <div class="mt-4 flex items-center justify-between">
                <strong class="text-lg text-primary-700">${{ dish.price }} <small class="text-[10px] font-medium">MXN</small></strong>
                <button type="button" class="palette-outline rounded-xl bg-primary-600 p-2 text-white hover:bg-primary-700" :aria-label="`Agregar ${dish.name}`" @click="addToCart(dish.id)"><Plus :size="17" /></button>
              </div>
              <div v-if="cart[dish.id]" class="mt-3 flex items-center justify-between rounded-lg bg-neutral-100 px-2 py-1 text-xs">
                <button type="button" class="palette-outline flex h-8 w-8 items-center justify-center rounded-full bg-white text-primary-700" aria-label="Quitar unidad" @click="removeFromCart(dish.id)"><Minus :size="14" /></button>
                <span>{{ cart[dish.id] }} en tu pedido</span>
                <button type="button" class="palette-outline flex h-8 w-8 items-center justify-center rounded-full bg-white text-primary-700" aria-label="Agregar unidad" @click="addToCart(dish.id)"><Plus :size="14" /></button>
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
          <div v-if="products.length > 1" class="hidden items-center gap-2 md:flex">
            <button type="button" class="carousel-control" aria-label="Desplazar productos a la izquierda" @click="scrollCarousel(productCarousel, -1)">
              <ChevronLeft :size="17" /> <span>Anterior</span>
            </button>
            <button type="button" class="carousel-control" aria-label="Desplazar productos a la derecha" @click="scrollCarousel(productCarousel, 1)">
              <span>Siguiente</span> <ChevronRight :size="17" />
            </button>
          </div>
        </div>
        <div ref="productCarousel" class="menu-carousel flex snap-x snap-mandatory gap-5 overflow-x-auto overscroll-x-contain pb-3 touch-pan-x" role="region" aria-label="Carrusel de productos">
          <article v-for="(product, index) in products" :key="product.id" :style="{ animationDelay: `${Math.min(index * 35, 280)}ms` }" class="menu-card w-[85%] shrink-0 snap-start overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-50 shadow-sm transition duration-300 ease-out hover:-translate-y-1 hover:shadow-lg sm:w-[45%] lg:w-[23%]">
            <div class="flex h-32 items-center justify-center bg-neutral-100">
              <img v-if="product.imageUrl" :src="product.imageUrl" :alt="product.name" class="h-full w-full object-cover" loading="lazy" />
            </div>
            <div class="p-4">
              <span class="text-[10px] font-bold uppercase tracking-wide text-primary-600">{{ product.tag }}</span>
              <h3 class="mt-2 font-bold text-secondary-900">{{ product.name }}</h3>
              <p v-if="product.description" class="mt-1 min-h-10 text-xs leading-relaxed text-secondary-600">{{ product.description }}</p>
              <div class="mt-4 flex items-center justify-between">
                <strong class="text-lg text-primary-700">${{ product.price }} <small class="text-[10px] font-medium">MXN</small></strong>
                <button type="button" class="palette-outline rounded-xl bg-primary-600 p-2 text-white hover:bg-primary-700" :aria-label="`Agregar ${product.name}`" @click="addToCart(product.id)"><Plus :size="17" /></button>
              </div>
              <div v-if="cart[product.id]" class="mt-3 flex items-center justify-between rounded-lg bg-neutral-100 px-2 py-1 text-xs">
                <button type="button" class="palette-outline flex h-8 w-8 items-center justify-center rounded-full bg-white text-primary-700" aria-label="Quitar unidad" @click="removeFromCart(product.id)"><Minus :size="14" /></button>
                <span>{{ cart[product.id] }} en tu pedido</span>
                <button type="button" class="palette-outline flex h-8 w-8 items-center justify-center rounded-full bg-white text-primary-700" aria-label="Agregar unidad" @click="addToCart(product.id)"><Plus :size="14" /></button>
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
          <button type="button" class="palette-outline rounded-full p-2 text-secondary-600 hover:bg-primary-50 hover:text-primary-700" aria-label="Cerrar carrito" :disabled="cartClosing" @click="closeCart">
            <X :size="20" />
          </button>
        </div>
        <div v-if="cartItems.length" class="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4 sm:p-5">
          <div v-for="{ item, quantity } in cartItems" :key="item.id" class="flex items-center gap-3 rounded-xl border border-neutral-200 bg-white p-3">
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-semibold text-secondary-900">{{ item.name }}</p>
              <p class="text-xs text-secondary-500">${{ item.price.toFixed(2) }} MXN · {{ quantity }} en el carrito</p>
            </div>
            <button type="button" class="palette-outline rounded-lg p-2 text-primary-700 hover:bg-primary-50" :aria-label="`Quitar ${item.name}`" @click="removeFromCart(item.id)">
              <Trash2 :size="17" />
            </button>
          </div>
        </div>
        <div v-else class="flex min-h-0 flex-1 items-center justify-center p-8 text-center text-sm text-secondary-500">
          Tu carrito está vacío.
        </div>
        <div class="space-y-3 border-t border-neutral-200 p-5">
          <div class="flex justify-between text-sm font-bold text-secondary-900">
            <span>Total</span>
            <span>${{ totalPrice.toFixed(2) }} MXN</span>
          </div>
          <button v-if="cartItems.length" type="button" class="palette-outline w-full rounded-xl px-4 py-2.5 text-sm font-semibold text-primary-700 hover:bg-primary-50" @click="clearCart">
            Vaciar carrito
          </button>
          <button
            type="button"
            :disabled="!totalItems"
            class="palette-outline w-full rounded-xl bg-primary-600 px-4 py-3 text-sm font-bold text-white hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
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
  scroll-behavior: smooth;
  scrollbar-width: none;
}

.menu-carousel::-webkit-scrollbar {
  display: none;
}

.menu-card {
  animation: menu-card-enter 420ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

.carousel-control {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  border: 1px solid var(--color-primary-200);
  border-radius: 0.625rem;
  background: var(--color-primary-50);
  padding: 0.5rem 0.75rem;
  color: var(--color-primary-700);
  font-size: 0.875rem;
  font-weight: 600;
  transition: background-color 180ms ease, border-color 180ms ease, color 180ms ease, transform 180ms ease;
}

.carousel-control:hover {
  transform: translateY(-1px);
  border-color: var(--color-primary-400);
  background: var(--color-primary-100);
  color: var(--color-primary-700);
}

.carousel-control:focus-visible {
  outline: 2px solid #c94d35;
  outline-offset: 2px;
}

@keyframes menu-card-enter {
  from {
    opacity: 0;
    transform: translateY(14px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .menu-carousel {
    scroll-behavior: auto;
  }

  .menu-card,
  .carousel-control {
    animation: none;
    transition: none;
  }
}
</style>
