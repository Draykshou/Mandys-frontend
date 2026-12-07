<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

// UI externa
import AppHeader from '@/components/AppHeader.vue';
import AppSidebar from '@/components/AppSidebar.vue';
import Button from '@/components/ui/Button.vue';
import { ShoppingBag, Search, Plus, Minus, Trash2, X, Receipt, Tag, Star, Wallet, Check, UserRound } from 'lucide-vue-next'
import AppToast from '@/components/AppToast.vue'
import { useToast } from '@/composables/useToast'

// Servicios y tipos
import useAuth from '@/composables/useAuth'
import { getMenuProducts, getMenuDishes, getMenuCombos } from '@/service/MenuService';
import { getCustomerByEmail } from '@/service/CustomersService';
import { createOrderCash } from '@/service/OrderCashService';
import type { MenuItem } from '@/types/Menu';
import type { OrderRequest } from '@/types/Orders';
import type { Customer } from '@/types/catalogs/CustomersDtos';
import axios from 'axios';
import { getEmployeeDiscountCode } from '@/service/EmployeesService';


definePage({
  meta: { roles: ["Cajero", "Administrador"] },
});

const titulo = ref('Menu')
const subtitulo = ref('Consulta el menu del restaurante')

const { state: toast, mostrar: mostrarToast, cerrar: cerrarToast } = useToast()

const { state: sesion } = useAuth()

// ------------------------------ Tabla Menu -------------------------------------------

// Búsqueda y filtros
const busqueda = ref('')
const categoriaActiva = ref<'all' | 'product' | 'dish' | 'combo'>('all')
const busquedaActiva = ref(false)

// Datos
const branchId = ref(2)
const menu = ref<MenuItem[]>([])
const cargando = ref(false)

// Obtener todos los registros de un catálogo
const cargarCatalogo = async (
  getData: typeof getMenuDishes,
  type: MenuItem['type']
): Promise<MenuItem[]> => {

  const elementos: MenuItem[] = []

  let pagina = 1
  let totalPaginas = 1

  do {
    const res = await getData(
      branchId.value,
      pagina,
      100,
      '',
      'name'
    )

    const nuevosItems = res.items.map(item => ({
      ...item,
      type
    })) as MenuItem[]

    elementos.push(...nuevosItems)

    totalPaginas = res.totalPages
    pagina = res.page + 1

  } while (pagina <= totalPaginas)

  return elementos
}

// Obtener todos los catálogos
const getMenu = async () => {
  cargando.value = true

  try {
    const [platillos, productos, combos] = await Promise.all([
      cargarCatalogo(getMenuDishes, 'dish'),
      cargarCatalogo(getMenuProducts, 'product'),
      cargarCatalogo(getMenuCombos, 'combo')
    ])

    menu.value = [
      ...platillos,
      ...productos,
      ...combos
    ].sort((a, b) => {
      return Number(b.isAvailable) - Number(a.isAvailable)
    })

  } catch (err) {
    console.error('No se pudo cargar el menú:', err)
  } finally {
    cargando.value = false
  }
}

const buscarCategoria = (categoria: 'all' | 'product' | 'dish' | 'combo') => {
  busquedaActiva.value = true
  categoriaActiva.value = categoria
}

// Limpiar todos los filtros
const limpiarFiltros = () => {
  busqueda.value = ''
  busquedaActiva.value = false
  categoriaActiva.value = 'all'
}

// Aplicar filtros
const menuFiltrado = computed(() => {
  let resultado = menu.value

  // Filtro por categoría
  if (categoriaActiva.value !== 'all') {
    resultado = resultado.filter(
      item => item.type === categoriaActiva.value
    )
  }

  // Filtro por nombre
  if (busquedaActiva.value && busqueda.value.trim()) {
    const texto = busqueda.value.trim().toLowerCase()

    resultado = resultado.filter(
      item => item.name.toLowerCase().includes(texto)
    )
  }

  return resultado
})

watch(busqueda, (nuevaBusqueda) => {
  if (nuevaBusqueda === '' && categoriaActiva.value === 'all') {
    busquedaActiva.value = false
  }
  else {
    busquedaActiva.value = true
  }
})


// ------------------------------ Tabla Orden -------------------------------------------

const ordenItems = ref<OrderMenuItem[]>([])

export type OrderMenuItem = MenuItem & {
  quantity: number;
};

const calcularSubtotal = (producto: OrderMenuItem) => {
  return producto.price * producto.quantity
}

const AgregarProductoAOrden = (producto: MenuItem) => {
  if (!ordenItems.value.some(item => item.id === producto.id && item.type === producto.type)) {
    ordenItems.value.push({
      ...producto,
      quantity: 1
    });
  }
}

const EliminarProductoDeOrden = (producto: OrderMenuItem) => {
  ordenItems.value = ordenItems.value.filter(item => !(item.id === producto.id && item.type === producto.type));
}

const productoExistenteEnOrden = (producto: MenuItem) => {
  return ordenItems.value.some(orden => orden.id === producto.id && orden.type === producto.type)
}

// ------------------------------ Apartado Venta -------------------------------------------
const tipoDescuentoActivo = ref<'cliente' | 'empleado' | null>(null)
const descuentoEmpleado = ref<Awaited<ReturnType<typeof getEmployeeDiscountCode>> | null>(null)



const inputDescuento = ref('')
const cliente = ref<Customer | null>(null)
const sePuedeAplicarDescuento = ref(false)
const mostrarResultadoBusquedaUsuario = ref(false)
const cantidadPagada = ref(0)
const usarPuntosCliente = ref(false)
const mensajeErrorDescuento = ref('')

const validarDescuento = async () => {
  mensajeErrorDescuento.value = ''

  if (!inputDescuento.value.trim()) {
    mensajeErrorDescuento.value = 'Ingrese un correo o código de descuento.'
    return
  }

  // Si ya hay un cliente asociado, no permitimos cambiarlo.
  if (cliente.value) return

  // Reiniciar validación anterior
  descuentoEmpleado.value = null
  tipoDescuentoActivo.value = null
  usarPuntosCliente.value = false
  sePuedeAplicarDescuento.value = false
  mostrarResultadoBusquedaUsuario.value = false

  const valor = inputDescuento.value.trim()
  const esCorreo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor)

  if (esCorreo) {
    try {
      const response = await getCustomerByEmail(valor)

      if (response) {
        cliente.value = response
        sePuedeAplicarDescuento.value = true
        mostrarResultadoBusquedaUsuario.value = true
      } else {
        mensajeErrorDescuento.value = 'No se encontró ningún cliente con ese correo.'
      }

    } catch (error) {
      console.error('Error al buscar cliente:', error)
      mensajeErrorDescuento.value = 'No se encontró ningún cliente con ese correo.'
    }

    return
  }

  // Validar código de empleado
  try {
    const response = await getEmployeeDiscountCode()

    if (valor === response.code) {
      descuentoEmpleado.value = response
      tipoDescuentoActivo.value = 'empleado'
    } else {
      mensajeErrorDescuento.value = 'Código de descuento incorrecto.'
    }

  } catch (error) {
    console.error('Error al validar descuento:', error)
    mensajeErrorDescuento.value = 'No se pudo validar el código de descuento.'
  }
}

const cambiarUsoPuntos = () => {
  if (!cliente.value) return

  usarPuntosCliente.value = !usarPuntosCliente.value
}

// Quitar cualquier descuento aplicado (cliente o empleado)
const quitarDescuento = () => {
  cliente.value = null
  descuentoEmpleado.value = null
  tipoDescuentoActivo.value = null
  usarPuntosCliente.value = false
  sePuedeAplicarDescuento.value = false
  mostrarResultadoBusquedaUsuario.value = false
  inputDescuento.value = ''
  mensajeErrorDescuento.value = ''
}

const importeOrden = computed(() =>
  Number(ordenItems.value.reduce((total, item) => total + item.price * item.quantity, 0).toFixed(2))
)

// Descuento aplicable según los puntos del cliente
const descuentoOrden = computed(() => {
  // Descuento por puntos del cliente
  if (cliente.value && usarPuntosCliente.value) {
    console.log(cliente.value.points)
    console.log(Math.min(importeOrden.value, cliente.value.points ?? 0))
    return Math.min(importeOrden.value, cliente.value.points ?? 0)
  }

  // Descuento de empleado
  if (tipoDescuentoActivo.value === 'empleado') {
    const porcentaje = descuentoEmpleado.value?.discountPercentage ?? 0
    return Number((importeOrden.value * (porcentaje / 100)).toFixed(2))
  }

  return 0
})

// Importe final después de aplicar el descuento
const importeTotal = computed(() => {
  console.log(importeOrden.value + " - " + descuentoOrden.value)
  return Number((importeOrden.value - descuentoOrden.value).toFixed(2))
})



const cambio = computed(() =>
  Number(Math.max(0, cantidadPagada.value - importeTotal.value).toFixed(2))
)

// Pago insuficiente: bloquea el botón de confirmar
const pagoInsuficiente = computed(() => cantidadPagada.value < importeTotal.value)

const procesandoVenta = ref(false)

const formatearMoneda = (valor: number) =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(valor)

const pagarExacto = () => {
  cantidadPagada.value = importeTotal.value
}

const confirmarVenta = async () => {
  if (pagoInsuficiente.value || procesandoVenta.value) return

  const payload: OrderRequest = {
    products: ordenItems.value
      .filter(item => item.type === 'product')
      .map(item => ({
        productId: item.id,
        quantity: item.quantity
      })),

    dishes: ordenItems.value
      .filter(item => item.type === 'dish')
      .map(item => ({
        dishId: item.id,
        quantity: item.quantity
      })),

    combos: ordenItems.value
      .filter(item => item.type === 'combo')
      .map(item => ({
        comboId: item.id,
        quantity: item.quantity
      })),

    customerId: cliente.value?.id ?? null,

    pointsToSpend: usarPuntosCliente.value
      ? descuentoOrden.value
      : null,

    employeeDiscountCode: tipoDescuentoActivo.value === 'empleado'
      ? descuentoEmpleado.value?.code ?? null
      : null,

    amountPaid: cantidadPagada.value
  }

  procesandoVenta.value = true

  try {
    await createOrderCash(payload)
    await mostrarToast(cambio.value > 0 ? 'Orden creada correctamente. Cambio a devolver: $ ' + cambio.value : 'Orden creada correctamente', 'exito')
    console.log('Venta registrada correctamente:', payload)
    estadoMenu()
  } catch (error) {
    console.error('Error al registrar la venta:', error)
    mostrarToast(obtenerMensajeError(error, 'No se pudo crear la orden'), 'error')
  } finally {
    procesandoVenta.value = false
  }
}

const obtenerMensajeError = (err: unknown, mensajePorDefecto: string) => {
  if (axios.isAxiosError(err)) {
    const mensaje = err.response?.data?.message
    if (typeof mensaje === 'string' && mensaje.trim() !== '') {
      return mensaje
    }
  }
  return mensajePorDefecto
}


// ------------------------------ Flujo de la vista -------------------------------------------
const ordenEnCurso = ref(false)
const ventaEnCurso = ref(false)
const modalVentaAbierto = ref(false)

const estadoMenu = () => {
  modalVentaAbierto.value = false
  ordenEnCurso.value = false
  ventaEnCurso.value = false
  ordenItems.value = []
  titulo.value = 'Menu'
  subtitulo.value = 'Consulta el menu del restaurante'
}

const estadoVenta = () => {
  quitarDescuento()
  ventaEnCurso.value = true
  ordenEnCurso.value = false
  cantidadPagada.value = 0
  sePuedeAplicarDescuento.value = false
  mostrarResultadoBusquedaUsuario.value = false
  titulo.value = 'Realizar venta'
  subtitulo.value = 'Confirma los datos de la orden y realiza la venta'
}

// Modal de venta
const abrirModalVenta = () => {
  if (ordenItems.value.length === 0) return
  estadoVenta()
  modalVentaAbierto.value = true
}

const cerrarModalVenta = () => {
  if (procesandoVenta.value) return
  modalVentaAbierto.value = false
  ventaEnCurso.value = false
}

onMounted(async () => {
  try {
    branchId.value = sesion.value.user?.branchId ?? 2
    getMenu()

  } catch (error) {
    console.error('Error al obtener el menú:', error)

  }
})


</script>

<template>
  <AppHeader />
  <div class="flex h-screen overflow-hidden bg-neutral-100 pt-16 text-secondary-800">

    <AppSidebar />

    <main class=" flex min-w-0 flex-1 overflow-hidden">

      <section class="flex-1 min-w-0 overflow-y-auto px-4 py-6 sm:px-8 sm:py-8">
        <header>
          <h1 class="text-title text-secondary-800">Menú</h1>
          <p class="text-neutral-500">Mira el menú del restaurante</p>
        </header>

        <div class="flex flex-col gap-4 mt-8">
          <!-- Filtro de busqueda -->
          <div class="flex flex-wrap items-center gap-3">

            <!-- Búsqueda -->
            <div v-if="!ventaEnCurso" class="relative w-72">
              <Search :size="20" class="absolute left-3 top-1/2 -translate-y-1/2 text-secondary-500" />

              <input v-model="busqueda" type="text" placeholder="Buscar productos..." class="w-full rounded-xl border border-neutral-300 bg-neutral-50
                  py-2 pl-10 pr-10 text-secondary-900 outline-none
                  focus:border-primary-600 focus:ring-2 focus:ring-primary-100
                  transition-all duration-200" />

              <button v-if="busqueda" class="absolute right-3 top-1/2 -translate-y-1/2"
                @click="busqueda = ''; busquedaActiva = false">
                <X :size="20" class="text-secondary-500 hover:text-primary-600" />
              </button>
            </div>

            <!-- Productos -->
            <Button label="Productos" :variant="categoriaActiva === 'product' ? 'neutral' : 'secondary'" width="w-36"
              @click="buscarCategoria('product')" />

            <!-- Platillos -->
            <Button label="Platillos" :variant="categoriaActiva === 'dish' ? 'neutral' : 'secondary'" width="w-36"
              @click="buscarCategoria('dish')" />

            <!-- Combos -->
            <Button label="Combos" :variant="categoriaActiva === 'combo' ? 'neutral' : 'secondary'" width="w-32"
              @click="buscarCategoria('combo')" />

            <!-- Limpiar filtros -->
            <Button v-if="busquedaActiva" label="Limpiar" :icon="X" variant="neutral" width="w-32"
              @click="limpiarFiltros" />

          </div>

          <div class="flex flex-wrap gap-4">
            <section v-for="item in menuFiltrado" :key="`${item.type}-${item.id}`"
              class="relative group rounded-2xl overflow-hidden " :class="{
                'bg-neutral-300': !item.isAvailable,
                'bg-secondary-800 border border-secondary-500': item.isAvailable && productoExistenteEnOrden(item),
                'bg-neutral-50': item.isAvailable && !productoExistenteEnOrden(item)
              }">
              <button class="rounded-2xl text-left hover:border hover:border-primary-600" :disabled="!item.isAvailable" @click="AgregarProductoAOrden(item)">
                <div class="h-70 w-70 rounded-t-2xl overflow-hidden bg-neutral-200">
                  <img
                    v-if="item.imageUrl"
                    :src="item.imageUrl"
                    :alt="item.name"
                    class="h-full w-full object-cover"
                    :class="{ 'grayscale opacity-50': !item.isAvailable }"
                  />
                </div>

                <div class="flex flex-col justify-between p-2 gap-2">
                  <label class="text-sm font-semibold" :class="{
                    'text-neutral-500': !item.isAvailable,
                    ' text-neutral-50': productoExistenteEnOrden(item),
                  }">
                    {{ item.name }}
                  </label>

                  <p class="text-sm font-semibold" :class="{
                    'text-primary-600': item.isAvailable && !productoExistenteEnOrden(item),
                    'text-neutral-500': !item.isAvailable,
                    ' text-neutral-50': productoExistenteEnOrden(item),
                  }">
                    {{ "$ " + item.price }}
                  </p>
                </div>
              </button>

              <!-- Mensaje de no disponible -->
              <div v-if="!item.isAvailable" class="absolute inset-0 flex items-center justify-center
              bg-black/30 opacity-0 group-hover:opacity-100
                transition-opacity duration-200 pointer-events-none">
                <span class="bg-neutral-900 text-white text-sm font-semibold px-4 py-2 rounded-lg">
                  No disponible
                </span>
              </div>
            </section>
          </div>
        </div>
      </section>


      <aside v-if="ordenItems.length > 0"
        class="w-80 shrink-0 h-full flex flex-col overflow-hidden bg-neutral-50 rounded-2xl border border-neutral-200 p-4">
        <!-- Encabezado fijo -->
        <div class="shrink-0">
          <div class="flex items-center justify-between mb-4">
            <div class="flex items-center gap-2">
              <ShoppingBag :size="20" class="text-primary-600" />
              <h2 class="font-bold text-lg">Orden actual</h2>
            </div>

            <span class="text-xs font-semibold text-green-600">
              En curso
            </span>
          </div>

          <div class="border-t border-neutral-200"></div>
        </div>

        <!-- Lista de productos con scroll -->
        <div class="flex-1 min-h-0 overflow-y-auto">
          <div class="flex flex-col gap-4 py-4">

            <div v-for="item in ordenItems" :key="`${item.type}-${item.id}`" class="flex gap-3">
              <!-- Imagen -->
               <div class="w-16 h-16 rounded-2xl overflow-hidden bg-neutral-200">
                <img v-if="item.imageUrl" :src="item.imageUrl" :alt="item.name"
                class="w-full h-full object-cover" />
               </div>
              
              <!-- Información -->
              <div class="flex-1 min-w-0">

                <div class="flex justify-between gap-2">
                  <p class="font-semibold text-sm truncate">
                    {{ item.name }}
                  </p>
                </div>

                <p class="text-xs text-neutral-500">
                  $ {{ item.price }} c/u
                </p>

                <!-- Cantidad -->
                <div class="flex items-center gap-3 mt-2">

                  <button @click="item.quantity = Math.max(1, item.quantity - 1)" :disabled="item.quantity <= 1"
                    class="rounded-lg border border-neutral-300 p-1 hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed">
                    <Minus :size="14" />
                  </button>

                  <span class="text-sm font-semibold w-4 text-center">
                    {{ item.quantity }}
                  </span>

                  <button @click="item.quantity++"
                    class="rounded-lg border border-neutral-300 p-1 hover:bg-neutral-100">
                    <Plus :size="14" />
                  </button>
                  <button @click="EliminarProductoDeOrden(item)" class="text-neutral-400 hover:text-red-500 shrink-0"
                    title="Eliminar producto">
                    <Trash2 :size="16" />
                  </button>

                </div>

                <p class="text-sm font-bold text-primary-600 mt-2">
                  $ {{ calcularSubtotal(item).toFixed(2) }}
                </p>

              </div>
            </div>

          </div>
        </div>

        <!-- Total fijo abajo -->
        <div class="shrink-0 border-t border-neutral-200 pt-4 mt-2">

          <div class="flex justify-between items-center">
            <span class="font-semibold text-secondary-700">
              Total
            </span>

            <span class="font-bold text-xl text-primary-600">
              $ {{ importeOrden.toFixed(2) }}
            </span>
          </div>

          <div class="mt-4 flex justify-end">
            <Button label="Confirmar órden" :variant="'primary'" width="w-45" @click="abrirModalVenta" />
          </div>
        </div>

      </aside>

      <!-- ===================== Modal de venta ===================== -->
      <Teleport to="body">
        <Transition enter-active-class="transition duration-200 ease-out" enter-from-class="opacity-0"
          leave-active-class="transition duration-150 ease-in" leave-to-class="opacity-0">
          <div v-if="modalVentaAbierto"
            class="fixed inset-0 z-50 flex items-center justify-center bg-secondary-900/60 p-4 backdrop-blur-sm"
            @click.self="cerrarModalVenta">

            <div role="dialog" aria-modal="true"
              class="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl bg-neutral-50 shadow-2xl">

              <!-- Encabezado -->
              <header class="flex items-center justify-between border-b border-neutral-200 px-6 py-4">
                <div class="flex items-center gap-3">
                  <span class="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-100 text-primary-600">
                    <Receipt :size="22" />
                  </span>
                  <div>
                    <h2 class="text-lg font-bold leading-tight text-secondary-800">Confirmar venta</h2>
                    <p class="text-sm text-neutral-500">Revisa la orden, aplica descuentos y registra el pago</p>
                  </div>
                </div>

                <button class="rounded-lg p-2 text-neutral-400 transition-colors hover:bg-neutral-200 hover:text-secondary-800"
                  title="Cerrar" @click="cerrarModalVenta">
                  <X :size="20" />
                </button>
              </header>

              <!-- Contenido -->
              <div class="grid min-h-0 flex-1 grid-cols-1 gap-6 overflow-y-auto p-6 md:grid-cols-5">

                <!-- Resumen de la orden -->
                <section class="flex min-h-0 flex-col md:col-span-3">
                  <h3 class="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-neutral-500">
                    <ShoppingBag :size="16" /> Resumen de la orden
                  </h3>

                  <div class="flex-1 overflow-hidden rounded-2xl border border-neutral-200 bg-white">
                    <div class="grid grid-cols-12 gap-2 bg-neutral-100 px-4 py-2 text-xs font-semibold uppercase text-neutral-500">
                      <span class="col-span-6">Nombre</span>
                      <span class="col-span-2 text-center">Cant.</span>
                      <span class="col-span-4 text-right">Subtotal</span>
                    </div>

                    <ul class="max-h-80 divide-y divide-neutral-100 overflow-y-auto">
                      <li v-for="item in ordenItems" :key="`${item.type}-${item.id}`"
                        class="grid grid-cols-12 items-center gap-2 px-4 py-3">
                        <div class="col-span-6 flex min-w-0 items-center gap-3">
                          <img v-if="item.imageUrl" :src="item.imageUrl" :alt="item.name"
                            class="h-10 w-10 shrink-0 rounded-lg object-cover" />
                          <div class="min-w-0">
                            <p class="truncate text-sm font-semibold text-secondary-800">{{ item.name }}</p>
                            <p class="text-xs text-neutral-500">{{ formatearMoneda(item.price) }} c/u</p>
                          </div>
                        </div>

                        <span class="col-span-2 text-center text-sm font-semibold text-secondary-800">
                          {{ item.quantity }}
                        </span>

                        <span class="col-span-4 text-right text-sm font-bold text-primary-600">
                          {{ formatearMoneda(calcularSubtotal(item)) }}
                        </span>
                      </li>
                    </ul>
                  </div>
                </section>

                <!-- Descuento, totales y pago -->
                <section class="flex flex-col gap-5 md:col-span-2">

                  <!-- Descuento -->
                  <div>
                    <h3 class="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-neutral-500">
                      <Tag :size="16" /> Descuento
                    </h3>

                    <!-- Sin descuento aplicado -->
                    <div v-if="!cliente && tipoDescuentoActivo !== 'empleado'" class="flex flex-col gap-2">
                      <div class="flex gap-2">
                        <input v-model="inputDescuento" type="text" placeholder="Correo del cliente o código"
                          class="w-full min-w-0 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-secondary-900 outline-none transition-all duration-200 focus:border-primary-600 focus:ring-2 focus:ring-primary-100"
                          @keydown.enter="validarDescuento" />
                        <button
                          class="shrink-0 rounded-xl bg-secondary-800 px-4 py-2 text-sm font-semibold text-neutral-50 transition-colors hover:bg-secondary-700"
                          @click="validarDescuento">
                          Aplicar
                        </button>
                      </div>
                      <p v-if="mensajeErrorDescuento" class="text-xs font-medium text-red-600">
                        {{ mensajeErrorDescuento }}
                      </p>
                    </div>

                    <!-- Cliente con puntos -->
                    <div v-else-if="cliente" class="rounded-2xl border border-neutral-200 bg-white p-4">
                      <div class="flex items-start justify-between gap-2">
                        <div class="flex min-w-0 items-center gap-3">
                          <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-100 text-primary-600">
                            <UserRound :size="20" />
                          </span>
                          <div class="min-w-0">
                            <p class="truncate text-sm font-semibold text-secondary-800">{{ cliente.firstName + ' ' + cliente.fatherLastName }}</p>
                            <p class="flex items-center gap-1 text-xs text-neutral-500">
                              <Star :size="12" class="text-primary-600" />
                              Puntos disponibles:
                              <span class="font-semibold text-primary-600">{{ (cliente.points ?? 0).toFixed(2) }}</span>
                            </p>
                          </div>
                        </div>

                        <button class="text-neutral-400 hover:text-red-500" title="Quitar descuento" @click="quitarDescuento">
                          <X :size="18" />
                        </button>
                      </div>

                      <button
                        class="mt-3 w-full rounded-xl border px-3 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                        :class="usarPuntosCliente
                          ? 'border-primary-600 bg-primary-600 text-neutral-50 hover:bg-primary-700'
                          : 'border-neutral-300 bg-white text-secondary-800 hover:bg-neutral-100'"
                        :disabled="!(cliente.points && cliente.points > 0)" @click="cambiarUsoPuntos">
                        {{ usarPuntosCliente ? 'Usando puntos' : 'Usar puntos' }}
                      </button>
                    </div>

                    <!-- Descuento de empleado -->
                    <div v-else class="flex items-center justify-between rounded-2xl border border-neutral-200 bg-white p-4">
                      <div>
                        <p class="text-sm font-semibold text-secondary-800">Descuento de empleado</p>
                        <p class="text-xs text-neutral-500">
                          {{ descuentoEmpleado?.discountPercentage ?? 0 }}% sobre el total de la orden
                        </p>
                      </div>
                      <button class="text-neutral-400 hover:text-red-500" title="Quitar descuento" @click="quitarDescuento">
                        <X :size="18" />
                      </button>
                    </div>
                  </div>

                  <!-- Totales -->
                  <div class="rounded-2xl bg-secondary-800 p-4 text-neutral-50">
                    <div class="flex items-center justify-between text-sm text-neutral-300">
                      <span>Total de la orden</span>
                      <span>{{ formatearMoneda(importeOrden) }}</span>
                    </div>
                    <div class="mt-1 flex items-center justify-between text-sm text-neutral-300">
                      <span>Descuento</span>
                      <span>- {{ formatearMoneda(descuentoOrden) }}</span>
                    </div>
                    <div class="my-3 border-t border-secondary-500"></div>
                    <div class="flex items-end justify-between">
                      <span class="text-sm font-semibold">Importe total</span>
                      <span class="text-2xl font-bold">{{ formatearMoneda(importeTotal) }}</span>
                    </div>
                  </div>

                  <!-- Pago -->
                  <div>
                    <h3 class="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-neutral-500">
                      <Wallet :size="16" /> Pago
                    </h3>

                    <div class="flex gap-2">
                      <div class="relative flex-1">
                        <span class="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-neutral-500">$</span>
                        <input v-model="cantidadPagada" type="number"  step="1"
                          class="w-full rounded-xl border bg-white py-2 pl-7 pr-3 text-right text-sm font-semibold text-secondary-900 outline-none transition-all duration-200 focus:ring-2"
                          :class="pagoInsuficiente
                            ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                            : 'border-neutral-300 focus:border-primary-600 focus:ring-primary-100'" />
                      </div>
                      <button
                        class="shrink-0 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm font-semibold text-secondary-800 transition-colors hover:bg-neutral-100"
                        @click="pagarExacto">
                        Exacto
                      </button>
                    </div>

                    <div class="mt-3 flex items-center justify-between text-sm">
                      <span class="text-neutral-500">Cambio</span>
                      <span class="font-bold" :class="cambio > 0 ? 'text-green-600' : 'text-secondary-800'">
                        {{ formatearMoneda(cambio) }}
                      </span>
                    </div>
                    <p v-if="pagoInsuficiente" class="mt-1 text-xs font-medium text-red-600">
                      La cantidad pagada no cubre el importe total.
                    </p>
                  </div>
                </section>
              </div>

              <!-- Acciones -->
              <footer class="flex justify-between gap-3 border-t border-neutral-200 bg-neutral-100/60 px-6 py-4">
                <button
                  class="rounded-xl border border-neutral-300 bg-white px-5 py-2.5 text-sm font-semibold text-secondary-800 transition-colors hover:bg-neutral-100 disabled:opacity-40"
                  :disabled="procesandoVenta" @click="cerrarModalVenta">
                  Cancelar
                </button>

                <button
                  class="flex items-center gap-2 rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-semibold text-neutral-50 transition-colors hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-40"
                  :disabled="pagoInsuficiente || procesandoVenta" @click="confirmarVenta">
                  <Check :size="18" />
                  {{ procesandoVenta ? 'Procesando...' : 'Confirmar venta' }}
                </button>
              </footer>
            </div>
          </div>
        </Transition>
      </Teleport>

      <AppToast :visible="toast.visible" :mensaje="toast.mensaje" :tipo="toast.tipo" :duracion="toast.duracion"
        @cerrar="cerrarToast" />
    </main>
  </div>
</template>