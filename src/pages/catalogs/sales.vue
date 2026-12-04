<script setup lang="ts">
import AppHeader from '@/components/AppHeader.vue';
import appSidebar from '@/components/AppSidebar.vue';
import useAuth from '@/composables/useAuth';
import { useToast } from '@/composables/useToast';
import { getBranches } from '@/service/BranchesService';
import { getSalesByBranch, getSales } from '@/service/SalesService';
import type { Branch } from '@/types/BranchesDtos';
import type { Orders } from '@/types/OrdersDtos';
import { computed, onMounted, reactive, ref } from 'vue';
import SalesHeader from '@/components/sales/SalesHeader.vue';
import CatalogFilter from '@/components/CatalogFilter.vue';
import CatalogTable from '@/components/CatalogTable.vue'
import type { CatalogColumn, CatalogRow } from '@/types/CatalogColumns/catalog'
import AppToast from '@/components/AppToast.vue'
import CashCutModal from '@/components/sales/CashCutModal.vue'
import { sendCashDiscrepancyEmail, type CashDiscrepancyEmail } from '@/service/DiscrepancyEmailService'
import { mensajeDeError } from '@/utils/apiError'

definePage({
  meta: { roles: ["Administrador", "Gerente de Operaciones", "Gerente Sucursal"] },
});

const { state: toast, mostrar: mostrarToast, cerrar: cerrarToast } = useToast()

const categoriasFiltro = ['Todos', 'Mayor Costo', 'Menor Costo', 'Mas Reciente', 'Mas Antiguo']

const filtro = reactive({
  busqueda: '',
  categoria: categoriasFiltro[0],
})

function limpiarFiltro(){
  filtro.busqueda = ''
  filtro.categoria = categoriasFiltro[0]
}

const search = async () => {
  await loadSales(1)
}

const getSalesFilter = () => {
  let orderBy = ''
  let status = ''
  switch (filtro.categoria) {
    case 'Mayor Costo':
      orderBy = '-totalCost'
      break
    case 'Menor Costo':
      orderBy = 'totalCost'
      break
    case 'Mas Reciente':
      orderBy = '-createdAt'
      break
    case 'Mas Antiguo':
      orderBy = 'createdAt'
      break
  }
  return { orderBy, status }
}

const { state: auth} = useAuth()
const rolUsuario = computed(() => auth.value.user?.role || '')
const cashCutModalOpen = ref(false)
const emailSending = ref(false)
const totalFicticioCorteCaja = 1250.5
const totalTeoricoRealCorteCaja = ref<number | null>(null)
const modoPruebaCorreo = true

const confirmarCorteCaja = () => {
  cashCutModalOpen.value = false
  mostrarToast('Corte realizado.', 'exito')
}

const confirmarReporteDescuadre = async (report: CashDiscrepancyEmail) => {
  const totalTeorico = modoPruebaCorreo
    ? report.theoreticalAmount
    : totalTeoricoRealCorteCaja.value
  if (totalTeorico === null) {
    cashCutModalOpen.value = false
    mostrarToast('Reporte simulado. No se envió correo: falta conectar el total teórico real.', 'error')
    return
  }

  emailSending.value = true
  try {
    await sendCashDiscrepancyEmail({
      ...report,
      theoreticalAmount: totalTeorico,
      isTest: modoPruebaCorreo,
    })
    cashCutModalOpen.value = false
    mostrarToast('Reporte de descuadre enviado.', 'error')
  } catch (error) {
    console.error('No se pudo enviar el reporte de descuadre:', error)
    const message = error instanceof Error
      ? error.message
      : mensajeDeError(error, 'No se pudo enviar el reporte de descuadre.')
    mostrarToast(message, 'error')
  } finally {
    emailSending.value = false
  }
}

const sales = ref<Orders | null>(null)

const salesColumns: CatalogColumn[] = [
  { key: 'id', label: 'Folio', type: 'text' },
  { key: 'cajero', label: 'Cajero', type: 'text' },
  { key: 'cliente', label: 'Cliente', type: 'text' },
  { key: 'fecha', label: 'Fecha de Venta', type: 'text'},
  { key: 'puntos ganados', label: 'Puntos Ganados', type: 'text' },
  { key: 'descuento aplicado', label: 'Descuento Aplicado', type: 'text' },
  { key: 'contenido', label: 'Contenido', type: 'button' },
  { key: 'total', label: 'Total', type: 'currency', align: 'right' },
]

const salesRows = computed<CatalogRow[]>(() =>
  (sales.value?.items ?? []).map(order => ({
    id: order.id,
    branchName: order.branchName,
    createdAt: new Date(order.createdAt).toLocaleString('es-MX'),
    paymentMethod: order.paymentMethod,
    status: order.status,
    totalAmount: order.totalAmount,
  }))
)

const page = ref(1)
const totalPages = ref(1)

const branches = ref<Branch[]>([]);
const selectedBranchId = ref<number>();
const selectedBranchName = ref<string>('');
const selectedBranchType = ref<boolean>();

const loadBranches = async () => {
  try {
    const { items } = await getBranches(1, 40, '', 'id');
    branches.value = items;

    if (branches.value.length > 0 && (rolUsuario.value === "Administrador" || rolUsuario.value === "Gerente de Operaciones")) {
      selectedBranchId.value = branches.value[0].id
      selectedBranchName.value = branches.value[0].name
      selectedBranchType.value = branches.value[0].warehouseOnly
    }
    else if(branches.value.length > 0){
      selectedBranchId.value = auth.value.user?.branchId
      selectedBranchName.value = branches.value.find(b => b.id === selectedBranchId.value)?.name ?? '' 
      selectedBranchType.value = branches.value.find(b => b.id === selectedBranchId.value)?.warehouseOnly
    }
  } catch (error) {
    console.error('Error al cargar sucursales:', error);
  }
};

onMounted(() => {
  void loadBranches()
})

const loadSales = async (p = 1) => {
  try {
    const { orderBy, status } = getSalesFilter();

    if (rolUsuario.value !== "Administrador" && rolUsuario.value !== "Gerente de Operaciones") {
      sales.value = await getSalesByBranch(p, 20, filtro.busqueda, orderBy, status);
    } else {
      sales.value = await getSales(selectedBranchId.value as number, p, 20, filtro.busqueda, orderBy, status);
    }
    console.log('Cargando ventas para la sucursal:', selectedBranchId.value);
    page.value = sales.value.page;
    totalPages.value = sales.value.totalPages;
    console.log('Ventas cargadas:', sales.value);
  } catch (err) {
    console.error('No se pudo cargar las ventas:', err);
  }
  
};

</script>

<template>
    <AppHeader />
    <div class="flex h-screen bg-neutral-100 text-secondary-800 pt-16">
      <appSidebar/>
    
      <div class="flex flex-1 flex-col overflow-hidden">
        <div class="flex-1 overflow-y-auto px-8 py-8">
          <SalesHeader
            :rol-usuario="rolUsuario"
            :branches="branches"
            v-model:selectedBranchId="selectedBranchId"
            :selected-branch-name="selectedBranchName"
            :show-cash-cut="true"
            @cash-cut="cashCutModalOpen = true"
          />

            <CashCutModal
              :open="cashCutModalOpen"
              :comparison-amount="totalFicticioCorteCaja"
              :branch-name="selectedBranchName"
              :sending="emailSending"
              :email-enabled="modoPruebaCorreo || totalTeoricoRealCorteCaja !== null"
              :email-test-mode="modoPruebaCorreo"
              @close="cashCutModalOpen = false"
              @cut-confirmed="confirmarCorteCaja"
              @discrepancy-reported="confirmarReporteDescuadre"
            />

          <CatalogFilter
          v-model:busqueda="filtro.busqueda"
          v-model:categoria="filtro.categoria"
          :categorias="categoriasFiltro"
          @buscar="search"
          @limpiar="limpiarFiltro"
          />

          <CatalogTable
          titulo="Ventas"
          :columns="salesColumns"
          :rows="salesRows"
          :total-registros="sales?.totalCount ?? 0"
          :pagina="page"
          :total-paginas="totalPages"
          :cant-action="false"
          />
          
          <AppToast
          :visible="toast.visible"
          :mensaje="toast.mensaje"
          :tipo="toast.tipo"
          :duracion="toast.duracion"
          @cerrar="cerrarToast"
          />
     </div>
    </div>
    </div>
</template>