<script setup lang="ts">
import { onMounted, ref } from 'vue'

// UI externa
import AppHeader from '@/components/AppHeader.vue';
import AppSidebar from '@/components/AppSidebar.vue';
import Button from '@/components/ui/Button.vue';
import { ShoppingBag, Search } from 'lucide-vue-next'

import type { MenuItem } from '@/types/Menu';
// Servicios y tipos
import { getMenuProducts, getMenuDishes, getMenuCombos } from '@/service/MenuService';

// ------------------------------ Tabla Menu -------------------------------------------

const busqueda = ref('')

const branchId = ref(2)
const loading = ref(false)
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
      const res = await source.getData(branchId.value, ultimaPagina.value + 1, 10, '', 'name')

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


const onScroll = (e: Event) => {
  const el = e.target as HTMLElement

  if (el.scrollTop + el.clientHeight >= el.scrollHeight - 80) {
    getMenu()
  }
}

// ------------------------------ Tabla Orden -------------------------------------------
const ordenEnCurso = ref(false)
const ordenItems = ref<MenuItem[]>([])

const AgregarProductoAOrden = (producto: MenuItem) => {
  if(ordenEnCurso.value && !ordenItems.value.some(item => item.id === producto.id && item.type === producto.type)) {

    ordenItems.value.push(producto)
  }
}

onMounted(async () => {
  try {
    loading.value = true

    menu.value = []
    ultimaPagina.value = 0
    catalogoActual.value = 0
    menuCargado.value = 0
    menuTope.value = 20

    console.log("llamada al metodo")
    await getMenu()
    console.log(menu.value)

  } catch (error) {
    console.error('Error al obtener el menú:', error)

  } finally {
    loading.value = false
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
          <h2 class="text-title text-secondary-900">{{ 'Caja' }}</h2>
          <p class="mt-1 text-body text-neutral-600">{{ 'Toma ordenes y consulta el menu y precios de los productos' }}
          </p>
        </div>
        <div>
          <Button label="Nueva orden" :icon="ShoppingBag" variant="primary" width="w-44" @click="ordenEnCurso = true"/>
        </div>
      </div>

      <!-- Menu y ordenes -->
      <div >
        <!-- Menu y barra de busqueda -->
        <div class="flex flex-col gap-4">
          <!-- Barra de busquda -->
          <div class="relative w-72">
            <Search :size="20" class="absolute left-3 top-1/2 -translate-y-1/2 text-secondary-500" />
            <input v-model="busqueda" type="text" placeholder="Buscar productos..." class="w-full rounded-xl border border-neutral-300 bg-neutral-50
              py-2 pl-10 pr-3 text-secondary-900 outline-none
              focus:border-primary-600 focus:ring-2 focus:ring-primary-100
              transition-all duration-200" />
          </div>

          <!-- --------------Menu---------------- -->
          <section class="overflow-hidden rounded-(--radius-card) border border-neutral-200 bg-neutral-50 shadow-sm">
            <div class="flex items-center justify-center border-b border-neutral-100 px-6 py-4">
              <div class="flex items-center gap-2">
                <h3 class="text-title text-secondary-900" style="font-size: 1.125rem">Menu</h3>
              </div>
            </div>
            <div class="max-h-[600px] overflow-y-auto overflow-x-auto" @scroll="onScroll">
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


                  <tr v-for="item in menu" 
                      :key="`${item.type}-${item.id}`"
                      class="border-b border-neutral-50 last:border-0 hover:bg-neutral-100/60"
                      :class="ordenEnCurso && (ordenItems.some(orden => orden.id === item.id)) ? 'bg-neutral-100' : ''"
                      @click="AgregarProductoAOrden(item)">

                    <td class="px-6 py-4 text-left"><span class="text-primary-800">{{ item.name || '—' }}</span></td>

                    <td class="px-6 py-4 text-left">{{ item.price }}</td>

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
        </div>

        <!-- Orden -->
        <div v-if="ordenEnCurso">
          <!-- Tabla de la orden -->
          <section class="overflow-hidden rounded-(--radius-card) border border-neutral-200 bg-neutral-50 shadow-sm mt-6">
            <div class="flex items-center justify-center border-b border-neutral-100 px-6 py-4">
              <div class="flex items-center gap-2">
                <h3 class="text-title text-secondary-900" style="font-size: 1.125rem">Orden en curso</h3>
              </div>
            </div>
            <div class="max-h-[600px] overflow-y-auto overflow-x-auto">
              <table class="w-full text-left text-body">
                <thead>
                  <tr
                    class="border-b border-neutral-100 bg-neutral-100/60 text-caption uppercase tracking-wide text-neutral-500">
                    <th class="px-6 py-3 text-left">Nombre</th>
                    <th class="px-6 py-3 text-left">Subtotal</th>
                    <th class="px-6 py-3 text-left">Precio</th>
                  </tr>
                </thead>

                <tbody class="divide-y divide-neutral-200 bg-neutral-50">

                  <tr v-for="item in ordenItems" 
                      :key="`${item.type}-${item.id}`"
                      class="border-b border-neutral-50 last:border-0 hover:bg-neutral-100/60">

                    <td class="px-6 py-4 text-left"><span class="text-primary-800">{{ item.name || '—' }}</span></td>

                    <td class="px-6 py-4 text-left">{{ item.price }}</td>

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
          <label class="mt-4 block text-caption text-neutral-600">Total: $0.00</label>
        </div>
      </div>
    </main>

  </div>
</template>