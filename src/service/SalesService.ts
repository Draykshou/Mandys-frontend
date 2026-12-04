import { api } from '@/lib/api-client'
import type { Orders } from '@/types/OrdersDtos'

export async function getSales(
    branchId: number,
    page = 1,
    pageSize = 20,
    search = '',
    orderBy = '',
    status = 'Ready',
){
    const response = await api.get<Orders>(`/branches/${branchId}/orders`, {
        params: {
            page,
            pageSize,
            search: search || undefined,
            orderBy,
            status,
        }
    })
    return response.data
}

export async function getSalesByBranch(
    page = 1,
    pageSize = 20,
    search = '',
    orderBy = '',
    status = 'Ready'
){
    const response = await api.get<Orders>(`/cash-registers`,{
        params: {
            page,
            pageSize,
            search: search || undefined,
            orderBy,
            status,
        }
    })
    return response.data
}

export async function postCashRegisterReconciliation(userId: number, reconciliation: number) {
    const response = await api.post(`/cash-registers/${userId}/reconciliation`, reconciliation)
    return response.data
}

export async function putReasonDiscrepancy(userId: number, reconciliationId: number, reason: string) {
    const response = await api.put(`/cash-registers/${userId}/reconciliations/${reconciliationId}/reason`, reason)
    return response.data
}