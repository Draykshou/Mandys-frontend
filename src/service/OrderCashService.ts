import { api } from '@/lib/api-client'
import type { OrderRequest, Orders } from '@/types/Orders'


export async function createOrderCash(payload: OrderRequest): Promise<void> {
  const response = await api.post(`/orders`, payload)
  return response.data
}

export async function getOrdersCash(
    page = 1,
    pageSize = 20,
    status = '',
    orderBy = ''
) : Promise<Orders> {

    const response = await api.get<Orders>('/orders', {
        params: {
            page,
            pageSize,
            status: status || undefined,
            orderBy
        }
    })

    return response.data
}

export async function payOrder(orderId: number, amountPaid: number): Promise<void> {
    const response = await api.post(`/orders/${orderId}/pay`, { amountPaid })
    return response.data
}