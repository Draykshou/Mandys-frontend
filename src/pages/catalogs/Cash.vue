<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

// UI externa
import AppHeader from '@/components/AppHeader.vue';
import AppSidebar from '@/components/AppSidebar.vue';
import Button from '@/components/ui/Button.vue';
import { ShoppingBag, Search, CircleX, CircleCheck, ChevronRight, ChevronLeft, Trash, CircleArrowRight, CircleArrowLeft, Tag, X } from 'lucide-vue-next'
import AppToast from '@/components/AppToast.vue'
import { useToast } from '@/composables/useToast'

// Servicios y tipos
import useAuth from '@/composables/useAuth'
import { getMenuProducts, getMenuDishes, getMenuCombos } from '@/service/MenuService';
import { getCustomers } from '@/service/CustomersService';
import { createOrderCash } from '@/service/OrderCashService';
import type { MenuItem } from '@/types/Menu';
import type { OrderRequest } from '@/types/Orders';
import type { Customer } from '@/types/catalogs/CustomersDtos';
import axios from 'axios';


definePage({
  meta: { roles: ["Cajero", "Administrador"]},
});

const titulo = ref('Menu')
const subtitulo = ref('Consulta el menu del restaurante')

const { state: toast, mostrar: mostrarToast, cerrar: cerrarToast } = useToast()

const { state: sesion } = useAuth()
const rolUsuario = computed(() => sesion.value.user?.role ?? '')


// ------------------------------ Tabla Menu -------------------------------------------

const busqueda = ref('')

const branchId = ref(2)
const menu = ref<MenuItem[]>([])

const menuCargado = ref(0)
const menuTope = ref(20)
const catalogoActual = ref(0)
const ultimaPagina = ref(0)

const sources = [
  {
    getData: getMenuDishes,
    type: 'dish' as const
  },
  {
    getData: getMenuProducts,
    type: 'product' as const
  },
  {
    getData: getMenuCombos,
    type: 'combo' as const
  }
]

const getMenu = async () => {
  console.log("Inicio del metodo")
  if (catalogoActual.value >= sources.length) return
  console.log("pasa la primer condicion")
  try {
    while (menuCargado.value < menuTope.value && catalogoActual.value < sources.length) {
      const source = sources[catalogoActual.value]
      const res = await source.getData(branchId.value, ultimaPagina.value + 1, 10, busqueda.value, 'name')

      const nuevosItems = res.items.map(item => ({ ...item, type: source.type })) as MenuItem[]

      console.log('Respuesta:', res)
      console.log('Elementos recibidos:', res.items)

      menu.value.push(...nuevosItems)

      console.log('Menú actualizado:', menu.value)
      menuCargado.value += nuevosItems.length

      // ultima pagina consultada
      ultimaPagina.value = res.page
      // si el catalogo se agoto pasamos al siguiente
      if (res.page >= res.totalPages || res.items.length === 0) {
        catalogoActual.value++
        ultimaPagina.value = 0
      }
    }

    // Preparamos el siguiente objetivo de carga
    if (menuCargado.value >= menuTope.value) {
      menuTope.value += 10
    }

  } catch (err) {
    console.error('No se pudo cargar el menú:', err)
  }
}

const reiniciarMenu = () => {
  menu.value = []
  menuCargado.value = 0
  menuTope.value = 20
  catalogoActual.value = 0
  ultimaPagina.value = 0
}

watch(busqueda, (_nuevaBusqueda, _busquedaAnterior, onCleanup) => {
  const timeout = setTimeout(async () => {
    reiniciarMenu()
    await getMenu()
  }, 300)

  onCleanup(() => clearTimeout(timeout))
})

const onScroll = (e: Event) => {
  const el = e.target as HTMLElement

  if (el.scrollTop + el.clientHeight >= el.scrollHeight - 80) {
    getMenu()
  }
}

// ------------------------------ Tabla Orden -------------------------------------------

const ordenItems = ref<OrderMenuItem[]>([])

export type OrderMenuItem = MenuItem & {
  quantity: number;
};

const AgregarProductoAOrden = (producto: MenuItem) => {
  if (ordenEnCurso.value && !ordenItems.value.some(item => item.id === producto.id && item.type === producto.type)) {

    ordenItems.value.push({
      ...producto,
      quantity: 1
    });
  }
}

const EliminarProductoDeOrden = (producto: OrderMenuItem) => {
  ordenItems.value = ordenItems.value.filter(item => !(item.id === producto.id && item.type === producto.type));
}

// ------------------------------ Apartado Venta -------------------------------------------
const correoUsuario = ref('')
const cliente = ref<Customer | null>(null)
const sePuedeAplicarDescuento = ref(false)
const mostrarResultadoBusquedaUsuario = ref(false)
const aplicarDescuento = ref(false)
const cantidadPagada = ref(0)

const buscarUsuario = async (correo: string) => {
  cliente.value = null
  mostrarResultadoBusquedaUsuario.value = false
  sePuedeAplicarDescuento.value = false

  console.log('Buscando usuario con correo:', correo)
  await getCustomers(1, 20, '', correo, '')
    .then(response => {
      if (response.items.length > 0 && correoUsuario.value !== '') {
        sePuedeAplicarDescuento.value = true
        cliente.value = response.items[0]
      } else {
        sePuedeAplicarDescuento.value = false
        cliente.value = null
      }
      mostrarResultadoBusquedaUsuario.value = true
    })
    .catch(error => {
      console.error('Error al buscar usuario:', error)
      sePuedeAplicarDescuento.value = false
      mostrarResultadoBusquedaUsuario.value = true
    })
    console.log('Usuario encontrado:', cliente.value)
}

const importeOrden = computed(() =>
  ordenItems.value.reduce((total, item) => total + item.price * item.quantity, 0)
)

// Descuento aplicable según los puntos del cliente
const descuentoOrden = computed(() =>
  aplicarDescuento.value
    ? Math.min(importeOrden.value, cliente.value?.points ?? 0)
    : 0
)

// Importe final después de aplicar el descuento
const importeTotal = computed(() =>
  Number((importeOrden.value - descuentoOrden.value).toFixed(2))
)

const cambio = computed(() =>
  Number(Math.max(0, cantidadPagada.value - importeTotal.value).toFixed(2))
)

const confirmarVenta = async () => {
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

    pointsToSpend: aplicarDescuento.value
      ? descuentoOrden.value
      : null,

    amountPaid: cantidadPagada.value
  }

  try {
    await createOrderCash(payload)
    await mostrarToast(cambio.value > 0 ? 'Orden creada correctamente. Cambio a devolver: $ ' + cambio.value : 'Orden creada correctamente', 'exito')
    console.log('Venta registrada correctamente:', payload)
    estadoMenu()
  } catch (error) {
    console.error('Error al registrar la venta:', error)
    mostrarToast(obtenerMensajeError(error, 'No se pudo crear la orden'), 'error')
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

const estadoMenu = () => {
  ordenEnCurso.value = false
  ventaEnCurso.value = false
  ordenItems.value = []
  titulo.value = 'Menu'
  subtitulo.value = 'Consulta el menu del restaurante'
}

const estadoOrden = () => {
  ordenEnCurso.value = true
  ventaEnCurso.value = false
  titulo.value = 'Tomar orden'
  subtitulo.value = 'Selecciona los productos del menu y agregalos a la orden'
}

const estadoVenta = () => {
  cliente.value = null
  correoUsuario.value = ''
  ventaEnCurso.value = true
  ordenEnCurso.value = false
  cantidadPagada.value = 0
  sePuedeAplicarDescuento.value = false
  mostrarResultadoBusquedaUsuario.value = false
  titulo.value = 'Realizar venta'
  subtitulo.value = 'Confirma los datos de la orden y realiza la venta'
}

onMounted(async () => {
  try {
    branchId.value = sesion.value.user?.branchId ?? 2

    menu.value = []
    ultimaPagina.value = 0
    catalogoActual.value = 0
    menuCargado.value = 0
    menuTope.value = 20
    cantidadPagada.value = 0

    console.log("llamada al metodo")
    await getMenu()
    console.log(menu.value)

  } catch (error) {
    console.error('Error al obtener el menú:', error)

  }
})

</script>

<template>
  <AppHeader />
  <div class="flex h-screen bg-neutral-100 text-secondary-800 pt-16">
    <AppSidebar />

    <main class="flex-1 overflow-y-auto px-8 py-8">
      <!--Header-->
      <div class="mb-6 flex items-start justify-between">
        <div>
          <h2 class="text-title text-secondary-900">{{ titulo }}</h2>
          <p class="mt-1 text-body text-neutral-600">{{ subtitulo }}
          </p>
        </div>
        <div>
          <Button v-if="!ordenEnCurso && !ventaEnCurso" label="Nueva orden" :icon="ShoppingBag" variant="primary"
            width="w-44" @click="estadoOrden" />
          <div v-if="ordenEnCurso" class="flex flex-row gap-4">
            <Button label="Cancelar" :icon="CircleX" variant="secondary" width="w-48" @click="estadoMenu" />
            <Button :disabled="ordenItems.length === 0" label="Continuar" :icon="CircleArrowRight" variant="primary" width="w-48" @click="estadoVenta" />
          </div>
          <div v-if="ventaEnCurso" class="flex flex-row gap-4">
            <Button label="Atras" :icon="CircleArrowLeft" variant="secondary" width="w-48" @click="estadoOrden" />
          </div>
        </div>
      </div>

      <div>
        <div v-if="!ventaEnCurso" class="relative w-72">
          <Search :size="20" class="absolute left-3 top-1/2 -translate-y-1/2 text-secondary-500" />
          <input v-model="busqueda" type="text" placeholder="Buscar productos..." class="w-full rounded-xl border border-neutral-300 bg-neutral-50
              py-2 pl-10 pr-3 text-secondary-900 outline-none
              focus:border-primary-600 focus:ring-2 focus:ring-primary-100
              transition-all duration-200" />
          <button v-if="busqueda" class="absolute right-3 top-1/2 -translate-y-1/2" @click="busqueda = ''">
            <X :size="20" class="text-secondary-500 hover:text-primary-600" />
          </button>
        </div>

        <!-- Menu y ordenes -->
        <div class="flex flex-row gap-6 pt-4 w-full">
          <!-- --------------Menu---------------- -->
          <section v-if="!ventaEnCurso"
            class="overflow-hidden rounded-(--radius-card) border border-neutral-200 bg-neutral-50 shadow-sm min-w-0"
            :class="ordenEnCurso ? 'flex-1' : 'w-full'">
            <div class="flex items-center justify-center border-b border-neutral-100 px-6 py-4">
              <div class="flex items-center gap-2">
                <h3 class="text-title text-secondary-900" style="font-size: 1.125rem">Menu</h3>
              </div>
            </div>
            <div class="max-h-150 overflow-y-auto overflow-x-auto" @scroll="onScroll">
              <table class="w-full text-left text-body">
                <thead>
                  <tr
                    class="border-b border-neutral-100 bg-neutral-100/60 text-caption uppercase tracking-wide text-neutral-500">
                    <th class="px-6 py-3 text-left">Nombre</th>
                    <th class="px-6 py-3 text-left">Precio</th>
                    <th class="px-6 py-3 text-left">Disponible</th>
                  </tr>
                </thead>

                <tbody class="divide-y divide-neutral-200 bg-neutral-50">


                  <tr v-for="item in menu" :key="`${item.type}-${item.id}`"
                    class="border-b border-neutral-50 last:border-0 hover:bg-neutral-100/60"
                    :class="ordenEnCurso && (ordenItems.some(orden => orden.id === item.id)) ? 'bg-secondary-50 border-secondary-50' : ''"
                    @click="AgregarProductoAOrden(item)">

                    <td class="px-6 py-4 text-left">
                      <span
                        :class="ordenEnCurso && (ordenItems.some(orden => orden.id === item.id)) ? 'text-secondary-400' : 'text-primary-800'">
                        {{ item.name || '—' }}
                      </span>
                    </td>

                    <td class="px-6 py-4 text-left"
                      :class="ordenEnCurso && (ordenItems.some(orden => orden.id === item.id)) ? 'text-secondary-400' : 'text-secondary-800'">
                      {{ '$ ' + item.price.toFixed(2) }}
                    </td>

                    <td class="px-6 py-4 text-left">
                      <span class="chip inline-flex w-12 items-center justify-center rounded-xl"
                        :class="item.isAvailable ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'"
                        style="padding: 0.25rem 0.625rem">
                        {{ item.isAvailable ? 'Sí' : 'No' }}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <!-- Orden -->
          <div v-if="ordenEnCurso || ventaEnCurso" class="flex-1 min-w-0">
            <!-- Tabla de la orden -->
            <section class="overflow-hidden rounded-(--radius-card) border border-neutral-200 bg-neutral-50 shadow-sm">
              <div class="flex items-center justify-center border-b border-neutral-100 px-6 py-4">
                <div class="flex items-center gap-2">
                  <h3 class="text-title text-secondary-900" style="font-size: 1.125rem">{{ ordenEnCurso ? 'Orden en curso' : 'Resumen de la orden' }}</h3>
                </div>
              </div>
              <div class="max-h-150 overflow-y-auto overflow-x-auto">
                <table class="w-full text-left text-body">
                  <thead>
                    <tr
                      class="border-b border-neutral-100 bg-neutral-100/60 text-caption uppercase tracking-wide text-neutral-500">
                      <th class="px-6 py-3 text-left">Nombre</th>
                      <th class="px-6 py-3 text-left">Cantidad</th>
                      <th class="px-6 py-3 text-left">Subtotal</th>
                    </tr>
                  </thead>

                  <tbody class="divide-y divide-neutral-200 bg-neutral-50">

                    <tr v-for="item in ordenItems" :key="`${item.type}-${item.id}`"
                      class="border-b border-neutral-50 last:border-0 hover:bg-neutral-100/60">

                      <td class="px-6 py-4 text-left">
                        <div class="flex items-center gap-2">
                          <span class="text-primary-800">{{ item.name || '—' }}</span>
                          <button v-if="!ventaEnCurso" @click="EliminarProductoDeOrden(item)">
                            <Trash class="text-neutral-300 hover:text-red-600" />
                          </button>
                        </div>
                      </td>

                      <td class="flex items-center px-6 py-4 text-left gap-4">
                        <button v-if="!ventaEnCurso"
                          class="flex items-center justify-center border border-neutral-200 rounded-full p-1 hover:bg-neutral-100 hover:border-primary-600"
                          @click="item.quantity = Math.max(1, item.quantity - 1)">
                          <ChevronLeft class="text-secondary-500 hover:text-primary-600" />
                        </button>

                        <span class="mx-2">{{ item.quantity }}</span>

                        <button v-if="!ventaEnCurso"
                          class="flex items-center justify-center border border-neutral-200 rounded-full p-1 hover:bg-neutral-100 hover:border-primary-600"
                          @click="item.quantity++">
                          <ChevronRight class="text-secondary-500 hover:text-primary-600" />
                        </button>
                      </td>

                      <td class="px-6 py-4 text-left">
                        <span>
                          {{ '$ ' + (item.price * item.quantity).toFixed(2) }}
                        </span>
                      </td>
                    </tr>

                    <tr v-if="ordenItems.length <= 0">
                      <td colspan="3" class="px-6 py-4 text-center text-neutral-500">Agrega productos a la orden</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
            <div class="flex justify-end mt-4">
              <label class="bg-neutral-50 text-secondary-800 rounded-xl px-4 py-2 inline-block shadow-sm">
                Total:
                <span class="text-primary-800">
                  {{ '$ ' + ordenItems.reduce((total, item) => item.price * item.quantity + total, 0).toFixed(2) }}
                </span>
              </label>
            </div>
          </div>

          <div v-if="ventaEnCurso" class="flex-1 min-w-0">
            <section class="overflow-hidden rounded-(--radius-card) border border-neutral-200 bg-neutral-50 shadow-sm">
              <div class="flex flex-col items-center justify-center border-b border-neutral-100 px-6 py-4">
                <div class="flex items-center gap-2">
                  <h3 class="text-title text-secondary-900" style="font-size: 1.125rem">{{ ordenEnCurso ? 'Orden en curso' : 'Resumen de la orden' }}</h3>
                </div>

                <hr class="my-2 w-full border-neutral-200" />

                <div class="flex flex-col text-center justify-center items-center gap-2">
                  <h3 class="font-bold">Aplicar descuentos</h3>
                  <p >Ingrese un correo para validar usuario</p>
                  <input v-model="correoUsuario" type="text" placeholder="Correo electrónico" class="w-64 my-4 rounded-xl border border-neutral-300 bg-neutral-50
                    py-2 pl-3 pr-3 text-secondary-900 outline-none
                    focus:border-primary-600 focus:ring-2 focus:ring-primary-100
                    transition-all duration-200"
                  />
                  <Button label="Buscar usuario" :icon="Search" variant="primary" width="w-48" @click="buscarUsuario(correoUsuario)" />
                  <p v-if="mostrarResultadoBusquedaUsuario" class="text-sm"
                    :class="sePuedeAplicarDescuento ? 'text-green-600' : 'text-red-600'">
                    {{ sePuedeAplicarDescuento ? 'Hola ' + cliente?.firstName + ' ' + cliente?.fatherLastName + '. Puede aplicar el descuento.' : 'Usuario no encontrado. No se puede aplicar el descuento.' }}
                  </p>
                  <p v-if="sePuedeAplicarDescuento" class="text-sm">Puntos disponibles: <span class="text-primary-600">{{ cliente?.points }}</span></p>
                  <Button v-if="sePuedeAplicarDescuento && !aplicarDescuento" label="Aplicar descuento" :icon="Tag" variant="secondary" width="w-64" @click="aplicarDescuento = true" />
                  <Button v-if="sePuedeAplicarDescuento && aplicarDescuento" label="Cancelar descuento" :icon="CircleX" variant="secondary" width="w-64" @click="aplicarDescuento = false" />
                </div>

                <hr class="my-2 w-full border-neutral-200" />

                <div class="flex flex-col pt-4 text-center justify-center items-center gap-2">
                  <h3 class="font-bold">Total de la orden</h3>
                  <p>Total de la orden: <span class="text-primary-600">{{ '$ ' + importeOrden.toFixed(2) }}</span></p>
                  <p>Descuento: <span class="text-primary-600">{{ aplicarDescuento ? '-$ ' + descuentoOrden.toFixed(2) : 'Sin descuento' }}</span></p>
                  <p>Importe total: <span class="text-primary-600">{{ '$ ' + importeTotal }}</span></p>
                  <input
                    id="cantidadPagada"
                    v-model.number="cantidadPagada"
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    class="w-48 rounded-xl border border-neutral-300 bg-neutral-50 px-3 py-2 text-center text-secondary-900 outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-100 transition-all duration-200"
                  />
                  <p v-if="cambio > 0" class="text-sm font-semibold">
                    Cambio a devolver:
                    <span class="text-primary-600">
                      {{ '$ ' + cambio.toFixed(2) }}
                    </span>
                  </p>
                  <Button :disabled="cantidadPagada < importeTotal" label="Confirmar" :icon="CircleCheck" variant="primary" width="w-48" @click="confirmarVenta" />
                </div>

              </div>
            </section>
          </div>
        </div>
      </div>
      <AppToast :visible="toast.visible" :mensaje="toast.mensaje" :tipo="toast.tipo" :duracion="toast.duracion"
          @cerrar="cerrarToast" />
    </main>

  </div>
</template>