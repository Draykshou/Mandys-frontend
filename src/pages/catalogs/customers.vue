<script setup lang="ts">
import { reactive, ref, onMounted } from 'vue'
import axios from 'axios'

// Componentes externos
import AppHeader from '@/components/AppHeader.vue'
import AppSidebar from '@/components/AppSidebar.vue'
import AppToast from '@/components/AppToast.vue'
import CatalogHeader from '@/components/CatalogHeader.vue'
import CatalogFilter from '@/components/CatalogFilter.vue'
import CustomersTable from '@/components/customers/CustomersTable.vue'
import CustomersModals from '@/components/customers/CustomersModals.vue'

// Servicios y tipos
import { useToast } from '@/composables/useToast'
import { useExportCatalog } from '@/composables/useExportCatalog'
import { deleteCustomer, getCustomers } from '@/service/CustomersService'
import type { Customer, Customers } from '@/types/catalogs/CustomersDtos'

// posiblemente eliminar
import type { CatalogColumn } from '@/types/CatalogColumns/catalog'

// ---------------------------------------------------------------------------
// Avisos
// ---------------------------------------------------------------------------
const { state: toast, mostrar: mostrarToast, cerrar: cerrarToast } = useToast()

// ---------------------------------------------------------------------------
// Definición del catálogo
// ---------------------------------------------------------------------------
interface DefinicionCatalogo {
  titulo: string
  subtitulo: string
  textoBoton: string
  categorias: string[]
  columnasExcel: CatalogColumn[]
}

const definicionClientes: DefinicionCatalogo = {
  titulo: 'Clientes',
  subtitulo: 'Gestión de los clientes del restaurante',
  textoBoton: 'Agregar Cliente',
  categorias: ['Alfabetico A-Z', 'Alfabetico Z-A'],
  columnasExcel: [
    { key: 'email', label: 'Correo electrónico', type: 'text' },
    { key: 'firstName', label: 'Nombre', type: 'text' },
    { key: 'fatherLastName', label: 'Apellido', type: 'text' },
  ],
}

// ---------------------------------------------------------------------------
// Estado de la vista
// ---------------------------------------------------------------------------
const REGISTROS_POR_PAGINA = 20

const clientes = ref<Customers | null>(null)
const paginaActual = ref(1)
const totalPaginas = ref(1)

const filtro = reactive({
  busqueda: '',
  categoria: definicionClientes.categorias[0],
})

// ---------------------------------------------------------------------------
// Carga de datos
// ---------------------------------------------------------------------------
const obtenerFiltrosClientes = () => {
  let orderBy = ''

  switch (filtro.categoria) {
    case 'Alfabetico A-Z':
      orderBy = 'lastName'
      break
    case 'Alfabetico Z-A':
      orderBy = '-lastName'
      break
    default:
      orderBy = 'lastName'
      break
  }

  return { orderBy }
}

const cargarClientes = async (pagina = 1) => {
  try {
    const { orderBy } = obtenerFiltrosClientes()
    const respuesta = await getCustomers(pagina, REGISTROS_POR_PAGINA, filtro.busqueda, '', orderBy)

    clientes.value = respuesta
    paginaActual.value = respuesta.page
    totalPaginas.value = respuesta.totalPages
  } catch (err) {
    console.error('No se pudieron cargar los clientes:', err)
  }
}

// ---------------------------------------------------------------------------
// Filtros, búsqueda y paginación
// ---------------------------------------------------------------------------
const buscar = async () => {
  await cargarClientes(1)
}

const limpiarFiltro = () => {
  filtro.busqueda = ''
  filtro.categoria = definicionClientes.categorias[0]
}

const cambiarPagina = async (pagina: number) => {
  await cargarClientes(pagina)
}

// ---------------------------------------------------------------------------
// Banear (eliminar) cliente
// ---------------------------------------------------------------------------
const clienteActual = ref<Customer | null>(null)
const modalBanearVisible = ref(false)

const abrirModalBanear = (cliente: Customer) => {
  clienteActual.value = cliente
  modalBanearVisible.value = true
}

const banearCliente = async () => {
  if (!clienteActual.value) return

  try {
    await deleteCustomer(clienteActual.value.id)
    mostrarToast('Cliente eliminado correctamente', 'eliminar')
    modalBanearVisible.value = false
    await cargarClientes(paginaActual.value)
  } catch (err) {
    mostrarToast(obtenerMensajeError(err, 'No se pudo eliminar el cliente'), 'error')
  }
}

// ---------------------------------------------------------------------------
// Exportación a Excel
// ---------------------------------------------------------------------------
/** Tamaño de página para traer el catálogo completo antes de generar el archivo. */
const TAMANO_PAGINA_EXPORTACION = 20

/** Recorre todas las páginas con `getCustomers` para que el Excel no se corte en la primera. */
const cargarCatalogo = async () => {
  const primera = await getCustomers(1, TAMANO_PAGINA_EXPORTACION, '')
  const items = [...primera.items]

  for (let pagina = 2; pagina <= primera.totalPages; pagina++) {
    const siguiente = await getCustomers(pagina, TAMANO_PAGINA_EXPORTACION, '')
    // Si una página viene vacía no hay nada más que traer.
    if (siguiente.items.length === 0) break
    items.push(...siguiente.items)
  }

  return items
}

const { exportando, exportar } = useExportCatalog()

const exportarTabla = () => {
  void exportar(
    'excel',
    {
      columns: definicionClientes.columnasExcel,
      titulo: definicionClientes.titulo,
    },
    cargarCatalogo,
  )
}

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------
const obtenerMensajeError = (err: unknown, mensajePorDefecto: string) => {
  if (axios.isAxiosError(err)) {
    const mensaje = err.response?.data?.message
    if (typeof mensaje === 'string' && mensaje.trim() !== '') {
      return mensaje
    }
  }
  return mensajePorDefecto
}

onMounted(() => cargarClientes())
</script>

<template>
  <AppHeader />
  <div class="flex h-screen bg-neutral-100 text-secondary-800 pt-16">
    <AppSidebar />
    <div class="flex flex-1 flex-col overflow-hidden">
      <main class="flex-1 overflow-y-auto px-8 py-8">
        <CatalogHeader
          :can-insert="false"
          :titulo="definicionClientes.titulo"
          :subtitulo="definicionClientes.subtitulo"
          :texto-boton="definicionClientes.textoBoton"
        />

        <CatalogFilter
          v-model:busqueda="filtro.busqueda"
          v-model:categoria="filtro.categoria"
          :categorias="definicionClientes.categorias"
          @buscar="buscar"
          @limpiar="limpiarFiltro"
        />

        <CustomersTable
          :clientes="clientes?.items ?? []"
          :total-registros="clientes?.totalCount ?? 0"
          :pagina="paginaActual"
          :total-paginas="totalPaginas"
          :tamano-pagina="REGISTROS_POR_PAGINA"
          :exportando="exportando"
          @banear="abrirModalBanear"
          @exportar="exportarTabla"
          @cambiar-pagina="cambiarPagina"
        />

        <CustomersModals
          v-if="modalBanearVisible"
          :customer="clienteActual ?? undefined"
          @close="modalBanearVisible = false"
          @delete="banearCliente"
        />

        <AppToast
          :visible="toast.visible"
          :mensaje="toast.mensaje"
          :tipo="toast.tipo"
          :duracion="toast.duracion"
          @cerrar="cerrarToast"
        />
      </main>
    </div>
  </div>
</template>