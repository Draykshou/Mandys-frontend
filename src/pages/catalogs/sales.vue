<script setup lang="ts">
import AppHeader from '@/components/AppHeader.vue'
import appSidebar from '@/components/AppSidebar.vue'
import useAuth from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import { useExportCatalog } from '@/composables/useExportCatalog'
import { getBranches } from '@/service/BranchesService'
import {
  getCashRegisterOrders,
  getCashRegisterReconciliationStatus,
  getCashRegisters,
  getSales,
  postCashRegisterReconciliation,
  putReasonDiscrepancy,
} from '@/service/SalesService'
import type { Branch } from '@/types/catalogs/BranchesDtos'
import type { CashRegister } from '@/types/CashRegisterDtos'
import type { CashRegisterReconciliation } from '@/types/CashRegisterReconciliationDtos'
import type { CashRegisterReconciliationStatus } from '@/types/CashRegisterReconciliationStatusDtos'
import type { Order, Orders } from '@/types/OrdersDtos'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import SalesHeader from '@/components/sales/SalesHeader.vue'
import CatalogFilter from '@/components/CatalogFilter.vue'
import CatalogTable from '@/components/CatalogTable.vue'
import type { CatalogColumn, CatalogRow } from '@/types/CatalogColumns/catalog'
import OrderContentModal from '@/components/sales/OrderContentModal.vue'
import AppToast from '@/components/AppToast.vue'
import CashCutModal from '@/components/sales/CashCutModal.vue'
import {
  isCashDiscrepancyEmailConfigured,
  sendCashDiscrepancyEmail,
  type CashDiscrepancyEmail,
} from '@/service/DiscrepancyEmailService'
import { mensajeDeError } from '@/utils/apiError'

definePage({
  meta: { roles: ['Administrador', 'Gerente de Operaciones', 'Gerente Sucursal'] },
})

const { state: toast, mostrar: mostrarToast, cerrar: cerrarToast } = useToast()
const { exportar } = useExportCatalog()
const CASH_CUT_RECOVERY_KEY = 'mandys-cash-cut-recovery'
let allCashRegisterSalesCache: { key: string; orders: Order[] } | null = null
const categoriasFiltro = ['Todos', 'Mayor Costo', 'Menor Costo', 'Mas Reciente', 'Mas Antiguo']
const filtro = reactive({
  busqueda: '',
  categoria: categoriasFiltro[0],
})

function limpiarFiltro() {
  filtro.busqueda = ''
  filtro.categoria = categoriasFiltro[0]
  void loadSales(1)
}

const search = async () => {
  await loadSales(1)
}

const getSalesFilter = () => {
  let orderBy = ''
  const status = ''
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

const { state: auth } = useAuth()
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
const selectedCashRegisterId = ref<number | 'all'>()
const cashRegisterStatus = ref<CashRegisterReconciliationStatus | null>(null)
const reconciliation = ref<CashRegisterReconciliation | null>(null)
const reconciliationUserId = ref<number>()
const reconciliationReasonSaved = ref(false)
const cashCutReason = ref('')
const cashCutReasonReview = ref(false)
const emailConfigured = isCashDiscrepancyEmailConfigured()

interface CashCutRecovery {
  operatorUserId: number
  branchId: number
  cashRegisterId: number
  branchName: string
  reconciliation: CashRegisterReconciliation
  reasonSaved: boolean
  reason: string
  reasonReview: boolean
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const isCashRegisterReconciliation = (value: unknown): value is CashRegisterReconciliation => {
  if (!isRecord(value)) return false
  const reconciliation = value
  return typeof reconciliation.id === 'number'
    && typeof reconciliation.branchId === 'number'
    && typeof reconciliation.userId === 'number'
    && typeof reconciliation.expectedAmount === 'number'
    && typeof reconciliation.countedAmount === 'number'
    && typeof reconciliation.discrepancy === 'number'
    && typeof reconciliation.hasDiscrepancy === 'boolean'
    && typeof reconciliation.status === 'string'
    && (reconciliation.reason === null || typeof reconciliation.reason === 'string')
    && (reconciliation.adjustmentTransactionId === null || typeof reconciliation.adjustmentTransactionId === 'number')
    && (reconciliation.resolvedAt === null || typeof reconciliation.resolvedAt === 'string')
    && typeof reconciliation.createdAt === 'string'
}

const isCashCutRecovery = (value: unknown): value is CashCutRecovery => {
  if (!isRecord(value)) return false
  return typeof value.operatorUserId === 'number'
    && typeof value.branchId === 'number'
    && typeof value.cashRegisterId === 'number'
    && typeof value.branchName === 'string'
    && isCashRegisterReconciliation(value.reconciliation)
    && typeof value.reasonSaved === 'boolean'
    && typeof value.reason === 'string'
    && typeof value.reasonReview === 'boolean'
}

const readCashCutRecovery = (): CashCutRecovery | null => {
  try {
    const stored = sessionStorage.getItem(CASH_CUT_RECOVERY_KEY)
    if (!stored) return null

    const value: unknown = JSON.parse(stored)
    if (isCashCutRecovery(value)) return value
    throw new Error('Invalid cash-cut recovery data.')
  } catch (error) {
    console.error('No se pudo restaurar el avance del corte:', error)
    clearCashCutRecovery()
    return null
  }
}

const clearCashCutRecovery = () => {
  try {
    sessionStorage.removeItem(CASH_CUT_RECOVERY_KEY)
  } catch (error) {
    console.error('No se pudo limpiar el avance guardado del corte:', error)
    mostrarToast('No se pudo limpiar el estado guardado del corte en esta pestaña.', 'error')
  }
}

const persistCashCutRecovery = () => {
  const currentReconciliation = reconciliation.value
  const operatorUserId = auth.value.user?.id
  const branchId = currentReconciliation?.branchId
  const cashRegisterId = reconciliationUserId.value
  if (
    !currentReconciliation
    || operatorUserId === undefined
    || branchId === undefined
    || cashRegisterId === undefined
  ) return

  const recovery: CashCutRecovery = {
    operatorUserId,
    branchId,
    cashRegisterId,
    branchName: selectedBranchName.value,
    reconciliation: currentReconciliation,
    reasonSaved: reconciliationReasonSaved.value,
    reason: cashCutReason.value,
    reasonReview: cashCutReasonReview.value,
  }

  try {
    sessionStorage.setItem(CASH_CUT_RECOVERY_KEY, JSON.stringify(recovery))
  } catch (error) {
    console.error('No se pudo guardar el avance del corte:', error)
    mostrarToast('No se pudo guardar el avance del corte. Evita recargar esta pestaña.', 'error')
  }
}

watch(
  [cashCutReason, cashCutReasonReview, reconciliationReasonSaved],
  persistCashCutRecovery,
  { flush: 'sync' },
)

const cashCutDisabled = computed(
  () => !requiereSelectorCaja.value
    || selectedCashRegisterId.value === undefined
    || selectedCashRegisterId.value === 'all'
    || cashRegisterSalesLoading.value
    || !cashRegisterFilterReady.value
    || cashRegisterStatus.value?.needsReconciliation !== true,
)

const branches = ref<Branch[]>([])
const selectedBranchId = ref<number>()
const selectedBranchName = ref('')
const sales = ref<Orders | null>(null)
const orderContentModalOpen = ref(false)
const selectedOrderForContent = ref<Order | null>(null)
const page = ref(1)
const totalPages = ref(1)

const verContenidoOrden = (row: CatalogRow) => {
  const order = sales.value?.items.find(item => String(item.id) === String(row.id))
  if (!order) {
    mostrarToast('No se encontró el contenido de esta venta.', 'error')
    return
  }

  selectedOrderForContent.value = order
  orderContentModalOpen.value = true
}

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

const mapSalesToRows = (orders: Order[]): CatalogRow[] =>
  orders.map(order => ({
    id: order.id,
    cajero: order.createdByUserName,
    cliente: order.customerName || 'No proporcionado',
    fecha: new Date(order.completedAt ?? order.createdAt).toLocaleString('es-MX'),
    puntosGanados: order.pointsEarned,
    descuentoAplicado: order.pointsSpent,
    total: order.totalAmount,
  }))

const salesRows = computed<CatalogRow[]>(() => {
  if (requiereSelectorCaja.value && !cashRegisterFilterReady.value) return []
  return mapSalesToRows(sales.value?.items ?? [])
})

const PAGE_SIZE_EXPORT = 100

const loadAllCashRegisterSales = async (
  userId: number,
  status: string,
  orderBy: string,
): Promise<Order[]> => {
  const firstPage = await getCashRegisterOrders(userId, 1, PAGE_SIZE_EXPORT, status, orderBy)
  const orders = [...firstPage.items]

  for (let currentPage = 2; currentPage <= firstPage.totalPages; currentPage++) {
    const result = await getCashRegisterOrders(userId, currentPage, PAGE_SIZE_EXPORT, status, orderBy)
    if (result.items.length === 0) break
    orders.push(...result.items)
  }

  return orders
}

const loadAllCashRegistersSales = async (status: string, orderBy: string): Promise<Order[]> => {
  const registerIds = cashRegisters.value.map(register => register.id).sort((a, b) => a - b)
  const cacheKey = `${registerIds.join(',')}|${status}|${orderBy}`
  if (allCashRegisterSalesCache?.key === cacheKey) return allCashRegisterSalesCache.orders

  const results = await Promise.all(
    registerIds.map(userId => loadAllCashRegisterSales(userId, status, orderBy)),
  )
  const orders = results.flat()
  const descending = orderBy.startsWith('-') || orderBy === ''
  const sortBy = orderBy.replace(/^-/, '') || 'createdAt'
  const getSortValue = (order: Order) =>
    sortBy === 'totalCost' || sortBy === 'totalAmount'
      ? order.totalAmount
      : Date.parse(order.createdAt)

  orders.sort((left, right) => {
    const difference = getSortValue(left) - getSortValue(right)
    return descending ? -difference : difference
  })

  allCashRegisterSalesCache = { key: cacheKey, orders }
  return orders
}

const filterAllCashRegisterSales = (orders: Order[], search: string): Order[] => {
  const query = search.trim().toLocaleLowerCase()
  if (!query) return orders

  return orders.filter(order =>
    [
      String(order.id),
      order.createdByUserName,
      order.customerName ?? '',
      order.customerId === null ? '' : String(order.customerId),
    ].some(value => value.toLocaleLowerCase().includes(query)),
  )
}

const loadAllBranchSales = async (
  branchId: number,
  search: string,
  status: string,
  orderBy: string,
): Promise<Order[]> => {
  const firstPage = await getSales(branchId, 1, PAGE_SIZE_EXPORT, search, orderBy, status)
  const orders = [...firstPage.items]

  for (let currentPage = 2; currentPage <= firstPage.totalPages; currentPage++) {
    const result = await getSales(branchId, currentPage, PAGE_SIZE_EXPORT, search, orderBy, status)
    if (result.items.length === 0) break
    orders.push(...result.items)
  }

  return orders
}

const exportTable = () => {
  const { orderBy, status } = getSalesFilter()
  const branchId = idSucursalParaVentas()
  const cashRegisterId = selectedCashRegisterId.value
  const search = filtro.busqueda
  const cashierName = typeof cashRegisterId === 'number'
    ? cashRegisters.value.find(register => register.id === cashRegisterId)?.fullName
    : undefined
  const selectedRegisterTitle = cashRegisterId === 'all' ? 'Todas las cajas' : cashierName
  const titleParts = [selectedBranchName.value, selectedRegisterTitle].filter(Boolean)
  const titulo = titleParts.length > 0 ? `Ventas - ${titleParts.join(' - ')}` : 'Ventas'

  void exportar(
    'excel',
    {
      columns: salesColumns,
      titulo,
    },
    async () => {
      const orders = requiereSelectorCaja.value
        ? cashRegisterId === 'all'
          ? filterAllCashRegisterSales(await loadAllCashRegistersSales(status, orderBy), search)
          : cashRegisterId === undefined
            ? []
            : await loadAllCashRegisterSales(cashRegisterId, status, orderBy)
        : branchId === undefined
          ? []
          : await loadAllBranchSales(branchId, search, status, orderBy)

      return mapSalesToRows(orders)
    },
  )
}

const loadBranches = async () => {
  try {
    const { items } = await getBranches(1, 40, '', 'id')
    branches.value = items.filter(branch => !branch.warehouseOnly)

    if (requiereSelectorSucursal.value && branches.value.length > 0) {
      selectedBranchId.value = branches.value[0].id
      selectedBranchName.value = branches.value[0].name
    } else {
      selectedBranchId.value = auth.value.user?.branchId ?? undefined
      selectedBranchName.value = branches.value.find(branch => branch.id === selectedBranchId.value)?.name ?? ''
    }
  } catch (error) {
    console.error('Error al cargar sucursales:', error)
  }
}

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
  requiereSelectorSucursal.value ? selectedBranchId.value : undefined

const finalizarCorte = async (mensaje: string, tipo: 'exito' | 'error' = 'exito') => {
  cashCutModalOpen.value = false
  reconciliation.value = null
  reconciliationUserId.value = undefined
  reconciliationReasonSaved.value = false
  cashCutReason.value = ''
  cashCutReasonReview.value = false
  clearCashCutRecovery()
  allCashRegisterSalesCache = null
  mostrarToast(mensaje, tipo)
  await loadSales(page.value)
}

const confirmarCorteCaja = async (countedAmount: number) => {
  const cashRegisterId = selectedCashRegisterId.value
  if (typeof cashRegisterId !== 'number') {
    mostrarToast('Selecciona una caja antes de confirmar el corte.', 'error')
    return
  }

  cashCutSubmitting.value = true
  try {
    reconciliation.value = await postCashRegisterReconciliation(cashRegisterId, countedAmount)
    reconciliationUserId.value = cashRegisterId
    persistCashCutRecovery()
  } catch (error) {
    console.error('No se pudo registrar el corte de caja:', error)
    mostrarToast(mensajeDeError(error, 'No se pudo registrar el corte de caja.'), 'error')
  } finally {
    cashCutSubmitting.value = false
  }
}

const confirmarReporteDescuadre = async (report: CashDiscrepancyEmail) => {
  const currentReconciliation = reconciliation.value
  const cashRegisterId = reconciliationUserId.value
  if (!currentReconciliation || cashRegisterId === undefined) {
    mostrarToast('No se encontró el corte para guardar el motivo del descuadre.', 'error')
    return
  }

  cashCutSubmitting.value = true
  try {
    if (!reconciliationReasonSaved.value) {
      await putReasonDiscrepancy(cashRegisterId, currentReconciliation.id, report.reason)
      reconciliationReasonSaved.value = true
      persistCashCutRecovery()
    }

    if (!emailConfigured) {
      await finalizarCorte('Motivo guardado; configura EmailJS para enviar el reporte.', 'error')
      return
    }

    emailSending.value = true
    await sendCashDiscrepancyEmail({
      ...report,
      theoreticalAmount: currentReconciliation.expectedAmount,
    })
    await finalizarCorte('Reporte de descuadre enviado.')
  } catch (error) {
    console.error('No se pudo guardar o enviar el reporte de descuadre:', error)
    const message = error instanceof Error
      ? error.message
      : mensajeDeError(error, 'No se pudo guardar o enviar el reporte de descuadre.')
    mostrarToast(message, 'error')
  } finally {
    emailSending.value = false
    cashCutSubmitting.value = false
  }
}

watch(
  [selectedCashRegisterId, selectedBranchId],
  ([cashRegisterId, branchId]) => {
    if (branchId !== undefined) {
      selectedBranchName.value = branches.value.find(item => item.id === branchId)?.name ?? ''
    }
    if (requiereSelectorCaja.value) {
      if (cashRegisterId === undefined) return
      void loadSales(1)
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
    const recovery = readCashCutRecovery()
    const operatorUserId = auth.value.user?.id
    const branchId = auth.value.user?.branchId
    if (recovery) {
      if (
        recovery.operatorUserId === operatorUserId
        && recovery.branchId === branchId
        && recovery.reconciliation.branchId === recovery.branchId
        && recovery.reconciliation.userId === recovery.cashRegisterId
      ) {
        selectedCashRegisterId.value = recovery.cashRegisterId
        selectedBranchName.value = recovery.branchName
        reconciliation.value = recovery.reconciliation
        reconciliationUserId.value = recovery.cashRegisterId
        reconciliationReasonSaved.value = recovery.reasonSaved
        cashCutReason.value = recovery.reason
        cashCutReasonReview.value = recovery.reasonReview
        cashCutModalOpen.value = true
      } else {
        clearCashCutRecovery()
      }
    }
  } else {
    cashRegisterFilterReady.value = true
  }
})

async function loadSales(p = 1) {
  if (requiereSelectorCaja.value) {
    const userId = selectedCashRegisterId.value
    if (userId === undefined) {
      sales.value = null
      cashRegisterStatus.value = null
      return
    }

    const { orderBy, status } = getSalesFilter()
    cashRegisterSalesLoading.value = true
    cashRegisterFilterReady.value = false
    cashRegisterFilterError.value = ''
    try {
      if (userId === 'all') {
        const allOrders = filterAllCashRegisterSales(
          await loadAllCashRegistersSales(status, orderBy),
          filtro.busqueda,
        )
        if (selectedCashRegisterId.value !== 'all') return

        const pageSize = 20
        const allPages = Math.max(1, Math.ceil(allOrders.length / pageSize))
        const currentPage = Math.min(Math.max(p, 1), allPages)
        const startIndex = (currentPage - 1) * pageSize
        sales.value = {
          totalCount: allOrders.length,
          page: currentPage,
          pageSize,
          totalPages: allPages,
          items: allOrders.slice(startIndex, startIndex + pageSize),
        }
        cashRegisterStatus.value = null
        page.value = currentPage
        totalPages.value = allPages
        cashRegisterFilterReady.value = true
        return
      }

      const [orders, statusResult] = await Promise.all([
        getCashRegisterOrders(userId, p, 20, status, orderBy),
        getCashRegisterReconciliationStatus(userId),
      ])
      if (selectedCashRegisterId.value !== userId) return

      sales.value = orders
      cashRegisterStatus.value = statusResult
      page.value = orders.page
      totalPages.value = orders.totalPages
      cashRegisterFilterReady.value = true
    } catch (error) {
      if (selectedCashRegisterId.value !== userId) return
      console.error('No se pudieron cargar las ventas y el estado de la caja:', error)
      cashRegisterFilterError.value = mensajeDeError(error, 'No se pudieron cargar las ventas de la caja.')
      cashRegisterStatus.value = null
      sales.value = null
      mostrarToast(cashRegisterFilterError.value, 'error')
    } finally {
      if (selectedCashRegisterId.value === userId) {
        cashRegisterSalesLoading.value = false
        cashRegisterFilterReady.value = !cashRegisterFilterError.value
      }
    }
    return
  }

  const branchId = idSucursalParaVentas()
  if (requiereSelectorSucursal.value && branchId === undefined) return

  try {
    const { orderBy, status } = getSalesFilter()
    if (branchId === undefined) return
    const result = await getSales(branchId, p, 20, filtro.busqueda, orderBy, status)
    if (selectedBranchId.value !== branchId) return
    sales.value = result
    page.value = result.page
    totalPages.value = result.totalPages
  } catch (error) {
    console.error('No se pudo cargar las ventas:', error)
  }
}
</script>

<template>
  <AppHeader />
  <div class="flex h-screen bg-neutral-100 pt-16 text-secondary-800">
    <appSidebar />

    <div class="flex flex-1 flex-col overflow-hidden">
      <div class="flex-1 overflow-y-auto px-8 py-8">
        <SalesHeader
          :rol-usuario="rolUsuario"
          :branches="branches"
          v-model:selected-branch-id="selectedBranchId"
          :cash-registers="cashRegisters"
          v-model:selected-cash-register-id="selectedCashRegisterId"
          :cash-cut-disabled="cashCutDisabled"
          :selected-branch-name="selectedBranchName"
          :show-cash-cut="true"
          :cash-register-selector-disabled="cashCutModalOpen"
          @cash-cut="cashCutModalOpen = true; reconciliation = null; reconciliationUserId = undefined; reconciliationReasonSaved = false; cashCutReason = ''; cashCutReasonReview = false"
        />

        <p
          v-if="requiereSelectorCaja && selectedCashRegisterId === 'all'"
          class="mb-4 text-sm text-neutral-700"
          role="status"
        >
          Mostrando las ventas conciliadas de todas las cajas. Para realizar un corte, selecciona una caja específica.
        </p>

        <p
          v-if="requiereSelectorCaja && cashRegisterStatus"
          class="mb-4 text-sm text-neutral-700"
          role="status"
        >
          Órdenes pendientes de corte: {{ cashRegisterStatus.unreconciledOrdersCount }}
        </p>

        <CashCutModal
          :open="cashCutModalOpen"
          :reconciliation="reconciliation"
          :branch-name="selectedBranchName"
          v-model:reason="cashCutReason"
          v-model:reason-review="cashCutReasonReview"
          :sending="emailSending || cashCutSubmitting"
          :reason-saved="reconciliationReasonSaved"
          :email-enabled="emailConfigured"
          @close="cashCutModalOpen = false"
          @cut-confirmed="confirmarCorteCaja"
          @cut-completed="finalizarCorte('Corte realizado.')"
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
          @exportar="exportTable"
          @cambiar-pagina="loadSales"
          @accion="verContenidoOrden"
        />
        <OrderContentModal
          :open="orderContentModalOpen"
          :order="selectedOrderForContent"
          @close="orderContentModalOpen = false"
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
