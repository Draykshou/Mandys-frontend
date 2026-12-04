import { api } from '@/lib/api-client'
import type { CashRegister } from '@/types/CashRegisterDtos'
import type { Orders } from '@/types/OrdersDtos'

export async function getCashRegisters(): Promise<CashRegister[]> {
    const response = await api.get<CashRegister[]>('/cash-registers')
    return response.data
}

export async function getSales(
    branchId: number,
    page = 1,
    pageSize = 20,
    search = '',
    orderBy = '',
    status = 'Ready',
    createdByUserId?: number,
){
    const response = await api.get<Orders>(`/branches/${branchId}/orders`, {
        params: {
            page,
            pageSize,
            search: search || undefined,
            orderBy,
            status,
            createdByUserId,
        }
    })
    return response.data
}

export async function getSalesByBranch(
    page = 1,
    pageSize = 20,
    search = '',
    orderBy = '',
    status = 'Ready',
    createdByUserId?: number,
){
    const response = await api.get<Orders>(`/orders`,{
        params: {
            page,
            pageSize,
            search: search || undefined,
            orderBy,
            status,
            createdByUserId,
        }
    })
    return response.data
}

export async function getCashRegisterSalesTotal(
    cashRegisterId: number,
    branchId?: number,
): Promise<number> {
    const pageSize = 20
    const getPage = (page: number) => branchId === undefined
        ? getSalesByBranch(page, pageSize, '', '', 'Ready', cashRegisterId)
        : getSales(branchId, page, pageSize, '', '', 'Ready', cashRegisterId)

    const firstPage = await getPage(1)
    if (firstPage.items.some(order => order.createdByUserId !== cashRegisterId)) {
        throw new Error('El endpoint de órdenes aún no filtra por createdByUserId. No se puede calcular el corte de esta caja de forma segura.')
    }
    const allOrders = [...firstPage.items]

    for (let page = 2; page <= firstPage.totalPages; page++) {
        const result = await getPage(page)
        if (result.items.some(order => order.createdByUserId !== cashRegisterId)) {
            throw new Error('El endpoint de órdenes aún no filtra por createdByUserId. No se puede calcular el corte de esta caja de forma segura.')
        }
        allOrders.push(...result.items)
    }

    return allOrders.reduce((total, order) => total + order.totalAmount, 0)
}

export async function postCashRegisterReconciliation(userId: number, reconciliation: number) {
    const response = await api.post(`/cash-registers/${userId}/reconciliation`, reconciliation)
    return response.data
}

export async function putReasonDiscrepancy(userId: number, reconciliationId: number, reason: string) {
    const response = await api.put(`/cash-registers/${userId}/reconciliations/${reconciliationId}/reason`, reason)
    return response.data
}