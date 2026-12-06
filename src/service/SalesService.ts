import { api } from '@/lib/api-client'
import type { CashRegister } from '@/types/CashRegisterDtos'
import type { CashRegisterReconciliation } from '@/types/CashRegisterReconciliationDtos'
import type { CashRegisterReconciliationStatus } from '@/types/CashRegisterReconciliationStatusDtos'
import type { Orders } from '@/types/OrdersDtos'

export async function getCashRegisters(): Promise<CashRegister[]> {
    const response = await api.get<CashRegister[]>('/cash-registers')
    return response.data
}

export async function getCashRegisterReconciliationStatus(
    userId: number,
    branchId?: number,
): Promise<CashRegisterReconciliationStatus> {
    const url = branchId === undefined
        ? `/cash-registers/${userId}/reconciliation/status`
        : `/branches/${branchId}/cash-registers/${userId}/reconciliation/status`
    const response = await api.get<CashRegisterReconciliationStatus>(url)
    return response.data
}

export async function getCashRegisterOrders(
    userId: number,
    page = 1,
    pageSize = 20,
    status = '',
    orderBy = '',
    branchId?: number,
): Promise<Orders> {
    const url = branchId === undefined
        ? `/cash-registers/${userId}/orders`
        : `/branches/${branchId}/cash-registers/${userId}/orders`
    const response = await api.get<Orders>(url, {
        params: {
            page,
            pageSize,
            status: status || undefined,
            orderBy: orderBy || undefined,
        },
    })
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

export async function postCashRegisterReconciliation(
    userId: number,
    countedAmount: number,
    branchId?: number,
): Promise<CashRegisterReconciliation> {
    const url = branchId === undefined
        ? `/cash-registers/${userId}/reconciliation`
        : `/branches/${branchId}/cash-registers/${userId}/reconciliation`
    const response = await api.post<CashRegisterReconciliation>(url, { countedAmount })
    return response.data
}

export async function putReasonDiscrepancy(
    userId: number,
    reconciliationId: number,
    reason: string,
    branchId?: number,
): Promise<CashRegisterReconciliation> {
    const url = branchId === undefined
        ? `/cash-registers/${userId}/reconciliations/${reconciliationId}/reason`
        : `/branches/${branchId}/cash-registers/${userId}/reconciliations/${reconciliationId}/reason`
    const response = await api.put<CashRegisterReconciliation>(url, { reason })
    return response.data
}