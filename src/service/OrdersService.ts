import { api } from '@/lib/api-client'
import type { OrderRequest } from '@/types/Orders'

export interface OrderLine {
  productId?: number
  dishId?: number
  comboId?: number
  name: string
  quantity: number
  unitPrice: number
  subtotal: number
}

export interface Order {
  id: number
  branchId: number
  branchName: string
  createdByUserId: number
  createdByRole: string
  customerId: number | null
  paymentMethod?: string | null
  cardLast4: string | null
  status: string
  completedAt: string | null
  subtotalAmount: number
  pointsSpent: number
  totalAmount: number
  pointsEarned: number
  amountPaid: number | null
  changeAmount: number | null
  products: OrderLine[]
  dishes: OrderLine[]
  combos: OrderLine[]
  createdAt: string
}

export interface PagedOrders {
  totalCount: number
  page: number
  pageSize: number
  totalPages: number
  items: Order[]
}

export interface CreateOrderPayload {
  products: { productId: number; quantity: number }[]
  dishes: { dishId: number; quantity: number }[]
  combos: { comboId: number; quantity: number }[]
  customerId: number | null
  pointsToSpend: number | null
  amountPaid: number | null
}

export async function createOrder(branchId: number, payload: OrderRequest): Promise<void> {
  if (!Number.isInteger(branchId) || branchId <= 0) {
    throw new Error(`ID de sucursal inválido: ${branchId}`)
  }

  await api.post(`/branches/${branchId}/orders`, payload)
}

export async function createOrderCash(payload: OrderRequest): Promise<void> {
  const response = await api.post(`/orders`, payload)
  return response.data
}


export async function getMyOrders(page = 1, pageSize = 10): Promise<PagedOrders> {
  const response = await api.get<PagedOrders>('/orders', {
    params: { page, pageSize, orderBy: 'createdAt desc' },
  })
  return response.data
}

export async function getMyAccumulatedPoints(): Promise<number> {
  const pageSize = 40
  const firstPage = await getMyOrders(1, pageSize)
  let totalPoints = firstPage.items.reduce((total, order) => total + order.pointsEarned, 0)

  for (let page = 2; page <= firstPage.totalPages; page += 1) {
    const nextPage = await getMyOrders(page, pageSize)
    totalPoints += nextPage.items.reduce((total, order) => total + order.pointsEarned, 0)
  }

  return totalPoints
}

export async function getOrderById(orderId: number): Promise<Order> {
  const response = await api.get<Order>(`/orders/${orderId}`)
  return response.data
}
