import { api } from '@/lib/api-client'
import type { OrderRequest, Orders } from '@/types/Orders'


export async function createOrderCash(payload: OrderRequest): Promise<void> {
  const response = await api.post(`/orders`, payload)
  return response.data
}