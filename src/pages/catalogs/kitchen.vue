<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { HubConnectionBuilder, LogLevel, type HubConnection } from '@microsoft/signalr'

import AppHeader from '@/components/AppHeader.vue'
import AppSidebar from '@/components/AppSidebar.vue'
import AppToast from '@/components/AppToast.vue'
import { useToast } from '@/composables/useToast'

import useAuth from '@/composables/useAuth'
import { getBranches } from '@/service/BranchesService'
import { getBranchOrders, getOrders } from '@/service/KitchenService'
import type { Branch } from '@/types/catalogs/BranchesDtos'
import type { KitchenOrdersPage } from '@/types/Kitchen'
import { mensajeDeError } from '@/utils/apiError'

import KitchenHeader from '@/components/kitchen/KitchenHeader.vue'
import KitchenOrdersList from '@/components/kitchen/KitchenOrdersList.vue'
import { ChefHat, ChevronLeft, ChevronRight } from 'lucide-vue-next'

definePage({
  meta: { roles: ['Administrador', 'Jefe Cocina'] },
})

const { state: toast, mostrar: mostrarToast, cerrar: cerrarToast } = useToast()

const { state: auth } = useAuth()
const rolUsuario = computed(() => auth.value.user?.role ?? '')
const esAdministrador = computed(() => rolUsuario.value === 'Administrador')

const branches = ref<Branch[]>([])
const selectedBranchId = ref<number | undefined>(undefined)
const selectedBranchName = ref<string>('')

const loadBranches = async () => {
  try {
    const response = await getBranches(1, 40, '', 'id', false)
    branches.value = response.items ?? []

    if (branches.value.length > 0) {
      selectedBranchId.value = branches.value[0].id
      selectedBranchName.value = branches.value[0].name
    }
  } catch (err) {
    console.error('Error al cargar sucursales:', err)
    mostrarToast(mensajeDeError(err, 'No se pudieron cargar las sucursales.'), 'error')
  }
}

const ordersPage = ref<KitchenOrdersPage | null>(null)
const loading = ref(false)
const completingIds = ref<number[]>([])
const page = ref(1)
const totalPages = ref(1)

const loadOrders = async (p = 1) => {
  if (esAdministrador.value && selectedBranchId.value === undefined) {
    return
  }

  loading.value = true
  try {
    const response = esAdministrador.value
      ? await getBranchOrders(selectedBranchId.value as number, p, 20)
      : await getOrders(p, 20)

    ordersPage.value = {
      ...response
    }

    page.value = ordersPage.value.page
    totalPages.value = ordersPage.value.totalPages
  } catch (err) {
    console.error('No se pudieron cargar las comandas:', err)
    mostrarToast(mensajeDeError(err, 'No se pudieron cargar las comandas.'), 'error')
  } finally {
    loading.value = false
  }
}

watch(selectedBranchId, (newId) => {
  if (newId === undefined) return
  const found = branches.value.find((branch) => branch.id === newId)
  selectedBranchName.value = found?.name ?? ''
  if (esAdministrador.value) {
    void loadOrders(1)
  }
})

watch(page, (page) => {
  loadOrders(page)
})

const apiBaseUrl = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')
const kitchenHubUrl = `${apiBaseUrl}/hubs/kitchen-orders`

let hubConnection: HubConnection | null = null

const connectKitchenHub = async () => {
  hubConnection = new HubConnectionBuilder()
    .withUrl(kitchenHubUrl, { withCredentials: true })
    .withAutomaticReconnect()
    .configureLogging(LogLevel.Warning)
    .build()

  hubConnection.on('OrdersUpdated', () => {
    void loadOrders(page.value)
  })

  try {
    await hubConnection.start()
  } catch (err) {
    console.error('No se pudo conectar al hub de cocina:', err)
  }
}

const disconnectKitchenHub = async () => {
  if (!hubConnection) return
  hubConnection.off('OrdersUpdated')
  try {
    await hubConnection.stop()
  } catch (err) {
    console.error('Error al desconectar del hub de cocina:', err)
  } finally {
    hubConnection = null
  }
}

onMounted(async () => {
  if (esAdministrador.value) {
    await loadBranches()
  } else {
    await loadOrders(1)
  }
  await connectKitchenHub()
})

onUnmounted(() => {
  void disconnectKitchenHub()
})
</script>

<template>
  <AppHeader />
  <div class="flex h-screen bg-neutral-100 text-secondary-800 pt-16">
    <AppSidebar />

    <div class="flex flex-1 flex-col overflow-hidden">
      <div class="flex-1 overflow-y-auto px-8 py-8">
        <KitchenHeader :rol-usuario="rolUsuario" :branches="branches" v-model:selectedBranchId="selectedBranchId"
          :selected-branch-name="selectedBranchName" />

        <section class="rounded-(--radius-card) border border-neutral-200 bg-neutral-50 shadow-sm">

          <!-- Encabezado de la sección -->
          <div class="flex items-center justify-between border-b border-neutral-200 px-6 py-4">
            <div class="flex items-center gap-2 text-label text-secondary-700">
              <ChefHat :size="20" class="text-primary-600" />
              <span>Comandas registradas</span>
            </div>
            <span class="rounded-full bg-neutral-100 px-3 py-1 text-caption font-semibold text-secondary-700">
              {{ totalPages }} {{ totalPages === 1 ? 'comanda' : 'comandas' }}
            </span>
          </div>

          <KitchenOrdersList :orders="ordersPage?.items ?? []" :loading="loading" :completing-ids="completingIds"
            :total="ordersPage?.totalCount ?? 0" @result="(m, t) => mostrarToast(m, t)" />

          <!-- Paginación -->
          <div
            class="flex items-center justify-between border-t border-neutral-200 px-6 py-4 text-body text-secondary-700">
            <span class="text-label text-neutral-600">
              Página {{ page }} de {{ totalPages }}
            </span>
            <div class="flex items-center gap-2">
              <button type="button" :disabled="page <= 1 || loading"
                class="flex items-center gap-1 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-label font-semibold text-secondary-700 transition-colors hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-50"
                @click="page = page - 1">
                <ChevronLeft :size="16" />
                Anterior
              </button>
              <button type="button" :disabled="page >= totalPages || loading"
                class="flex items-center gap-1 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-label font-semibold text-secondary-700 transition-colors hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-50"
                @click="page = page - 1">
                Siguiente
                <ChevronRight :size="16" />
              </button>
            </div>
          </div>
        </section>

        <AppToast :visible="toast.visible" :mensaje="toast.mensaje" :tipo="toast.tipo" :duracion="toast.duracion"
          @cerrar="cerrarToast" />
      </div>
    </div>
  </div>
</template>
