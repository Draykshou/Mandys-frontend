<script setup lang="ts">
import AppHeader from '@/components/AppHeader.vue';
import appSidebar from '@/components/AppSidebar.vue';
import useAuth from '@/composables/useAuth';
import { useToast } from '@/composables/useToast';
import { getBranches } from '@/service/BranchesService';
import { getCashRegisterSalesTotal, getCashRegisters, getSalesByBranch, getSales, postCashRegisterReconciliation } from '@/service/SalesService';
import type { Branch } from '@/types/BranchesDtos';
import type { CashRegister } from '@/types/CashRegisterDtos';
import type { Orders } from '@/types/OrdersDtos';
import { computed, onMounted, reactive, ref, watch } from 'vue';
import SalesHeader from '@/components/sales/SalesHeader.vue';
import CatalogFilter from '@/components/CatalogFilter.vue';
import CatalogTable from '@/components/CatalogTable.vue'
import type { CatalogColumn, CatalogRow } from '@/types/CatalogColumns/catalog'
import AppToast from '@/components/AppToast.vue'
import CashCutModal from '@/components/sales/CashCutModal.vue'
import {
  isCashDiscrepancyEmailConfigured,
  sendCashDiscrepancyEmail,
  type CashDiscrepancyEmail,
} from '@/service/DiscrepancyEmailService'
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
const requiereSelectorCaja = computed(() => rolUsuario.value === 'Gerente Sucursal')
const requiereSelectorSucursal = computed(
  () => rolUsuario.value === 'Administrador' || rolUsuario.value === 'Gerente de Operaciones',
)
const cashCutModalOpen = ref(false)
const emailSending = ref(false)
const cashCutSubmitting = ref(false)
const cashRegisterSalesLoading = ref(false)
const cashRegisterFilterError = ref('')
const cashRegisterFilterReady = ref(false)
const cashRegisters = ref<CashRegister[]>([])
const selectedCashRegisterId = ref<number>()
const totalTeoricoCorteCaja = ref<number | null>(null)
const emailConfigured = isCashDiscrepancyEmailConfigured()

const cashCutDisabled = computed(
  () => !requiereSelectorCaja.value
    || !selectedCashRegisterId.value
    || cashRegisterSalesLoading.value
    || !cashRegisterFilterReady.value
    || totalTeoricoCorteCaja.value === null,
)

const confirmarCorteCaja = async (declaredAmount: number) => {
  const cashRegisterId = selectedCashRegisterId.value
  if (cashRegisterId === undefined) {
    mostrarToast('Selecciona una caja antes de confirmar el corte.', 'error')
    return
  }

  cashCutSubmitting.value = true
  try {
    await postCashRegisterReconciliation(cashRegisterId, declaredAmount)
    cashCutModalOpen.value = false
    mostrarToast('Corte realizado.', 'exito')
  } catch (error) {
    console.error('No se pudo registrar el corte de caja:', error)
    mostrarToast(mensajeDeError(error, 'No se pudo registrar el corte de caja.'), 'error')
  } finally {
    cashCutSubmitting.value = false
  }
}

const confirmarReporteDescuadre = async (report: CashDiscrepancyEmail) => {
  const totalTeorico = totalTeoricoCorteCaja.value
  if (!cashRegisterFilterReady.value || totalTeorico === null || selectedCashRegisterId.value === undefined) {
    mostrarToast('No se puede enviar el reporte sin el total verificado de la caja seleccionada.', 'error')
    return
  }

  emailSending.value = true
  try {
    await sendCashDiscrepancyEmail({
      ...report,
      theoreticalAmount: totalTeorico,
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
  { key: 'fecha', label: 'Fecha de Venta', type: 'text' },
  { key: 'puntosGanados', label: 'Puntos Ganados', type: 'text' },
  { key: 'descuentoAplicado', label: 'Descuento Aplicado', type: 'text' },
  { key: 'contenido', label: 'Contenido', type: 'button' },
  { key: 'total', label: 'Total', type: 'currency', align: 'right' },
]

const salesRows = computed<CatalogRow[]>(() => {
  if (requiereSelectorCaja.value && !cashRegisterFilterReady.value) return []
  return (sales.value?.items ?? [])
    .filter(order => !requiereSelectorCaja.value || order.createdByUserId === selectedCashRegisterId.value)
    .map(order => ({
      id: order.id,
      cajero: `Cajero #${order.createdByUserId}`,
      cliente: order.customerId === null ? 'No proporcionado' : `Cliente #${order.customerId}`,
      fecha: new Date(order.completedAt ?? order.createdAt).toLocaleString('es-MX'),
      puntosGanados: order.pointsEarned,
      descuentoAplicado: order.pointsSpent,
      total: order.totalAmount,
    }))
})

const page = ref(1)
const totalPages = ref(1)

const branches = ref<Branch[]>([]);
const selectedBranchId = ref<number>();
const selectedBranchName = ref<string>('');
const selectedBranchType = ref<boolean>();

const loadBranches = async () => {
  try {
    const { items } = await getBranches(1, 40, '', 'id');
    branches.value = items.filter(branch => !branch.warehouseOnly);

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

const loadCashRegisters = async () => {
  try {
    cashRegisters.value = await getCashRegisters()
    const userId = Number(auth.value.user?.id)
    selectedCashRegisterId.value = cashRegisters.value.find(register => register.id === userId)?.id
      ?? cashRegisters.value[0]?.id
  } catch (error) {
    console.error('No se pudieron cargar las cajas:', error)
    mostrarToast(mensajeDeError(error, 'No se pudieron cargar las cajas.'), 'error')
  }
}

const idSucursalParaVentas = () =>
  rolUsuario.value === 'Administrador' || rolUsuario.value === 'Gerente de Operaciones'
    ? selectedBranchId.value
    : undefined

const loadCashRegisterTotal = async (cashRegisterId: number) => {
  const branchId = idSucursalParaVentas()
  cashRegisterSalesLoading.value = true
  totalTeoricoCorteCaja.value = null
  cashRegisterFilterReady.value = false
  cashRegisterFilterError.value = ''

  try {
    const total = await getCashRegisterSalesTotal(cashRegisterId, branchId)
    if (selectedCashRegisterId.value === cashRegisterId && idSucursalParaVentas() === branchId) {
      totalTeoricoCorteCaja.value = total
      cashRegisterFilterReady.value = true
    }
  } catch (error) {
    if (selectedCashRegisterId.value === cashRegisterId && idSucursalParaVentas() === branchId) {
      console.error('No se pudo calcular el total de la caja:', error)
      cashRegisterFilterError.value = mensajeDeError(error, 'No se pudo calcular el total de la caja.')
      mostrarToast(cashRegisterFilterError.value, 'error')
    }
  } finally {
    if (selectedCashRegisterId.value === cashRegisterId && idSucursalParaVentas() === branchId) {
      cashRegisterSalesLoading.value = false
    }
  }
}

watch(
  [selectedCashRegisterId, selectedBranchId],
  ([cashRegisterId, branchId]) => {
    if (branchId !== undefined) {
      const branch = branches.value.find(item => item.id === branchId)
      selectedBranchName.value = branch?.name ?? ''
      selectedBranchType.value = branch?.warehouseOnly
    }
    if (requiereSelectorCaja.value) {
      if (cashRegisterId === undefined) return
      void loadSales(1)
      void loadCashRegisterTotal(cashRegisterId)
      return
    }

    cashRegisterFilterReady.value = true
    if (requiereSelectorSucursal.value && branchId === undefined) return
    void loadSales(1)
  },
)

onMounted(async () => {
  await loadBranches()
  if (requiereSelectorCaja.value) {
    await loadCashRegisters()
  } else {
    cashRegisterFilterReady.value = true
  }
})

const loadSales = async (p = 1) => {
  try {
    const filterCashRegisterId = requiereSelectorCaja.value ? selectedCashRegisterId.value : undefined
    if (requiereSelectorCaja.value && filterCashRegisterId === undefined) {
      sales.value = null
      return
    }
    const branchId = idSucursalParaVentas()

    const { orderBy, status } = getSalesFilter();

    if (rolUsuario.value !== "Administrador" && rolUsuario.value !== "Gerente de Operaciones") {
      const result = await getSalesByBranch(p, 20, filtro.busqueda, orderBy, status, filterCashRegisterId)
      if (filterCashRegisterId !== undefined && selectedCashRegisterId.value !== filterCashRegisterId) return
      sales.value = result
    } else {
      if (branchId === undefined) return
      const result = await getSales(branchId, p, 20, filtro.busqueda, orderBy, status)
      if (selectedBranchId.value !== branchId) return
      sales.value = result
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
            :cash-registers="cashRegisters"
            v-model:selected-cash-register-id="selectedCashRegisterId"
            :cash-cut-disabled="cashCutDisabled"
            :selected-branch-name="selectedBranchName"
            :show-cash-cut="true"
            @cash-cut="cashCutModalOpen = true"
          />

            <CashCutModal
              :open="cashCutModalOpen"
              :comparison-amount="totalTeoricoCorteCaja ?? 0"
              :branch-name="selectedBranchName"
              :sending="emailSending || cashCutSubmitting"
              :email-enabled="emailConfigured"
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
          :total-registros="!requiereSelectorCaja || cashRegisterFilterReady ? sales?.totalCount ?? 0 : 0"
          :pagina="!requiereSelectorCaja || cashRegisterFilterReady ? page : 1"
          :total-paginas="!requiereSelectorCaja || cashRegisterFilterReady ? totalPages : 1"
          :cant-action="false"
          />
          <p v-if="requiereSelectorCaja && cashRegisterSalesLoading" class="mt-3 text-sm text-neutral-600" role="status">
            Cargando las ventas de la caja seleccionada…
          </p>
          <p v-else-if="requiereSelectorCaja && cashRegisterFilterError" class="mt-3 text-sm text-red-700" role="alert">
            {{ cashRegisterFilterError }}
          </p>
          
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