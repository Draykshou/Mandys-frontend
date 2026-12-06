import { api } from '@/lib/api-client'
import type { KitchenOrder, KitchenOrdersPage } from '@/types/Kitchen'

type RawOrdersResponse = KitchenOrdersPage | KitchenOrder[]

function normalizeOrdersResponse(
  data: RawOrdersResponse,
  fallbackPage: number,
  fallbackPageSize: number,
): KitchenOrdersPage {
  if (Array.isArray(data)) {
    return {
      totalCount: data.length,
      page: fallbackPage,
      pageSize: fallbackPageSize,
      totalPages: Math.max(1, Math.ceil(data.length / fallbackPageSize)),
      items: data,
    }
  }

  return {
    totalCount: data?.totalCount ?? data?.items?.length ?? 0,
    page: data?.page ?? fallbackPage,
    pageSize: data?.pageSize ?? fallbackPageSize,
    totalPages: Math.max(1, data?.totalPages ?? 1),
    items: Array.isArray(data?.items) ? data.items : [],
  }
}

export async function getOrders(
  page = 1,
  pageSize = 20,
  paymentMethod = '',
  orderBy = '',
): Promise<KitchenOrdersPage> {
  const response = await api.get<RawOrdersResponse>('/orders', {
    params: {
      page,
      pageSize,
      paymentMethod: paymentMethod || undefined,
      orderBy: orderBy || undefined,
    },
  })

  return normalizeOrdersResponse(response.data, page, pageSize)
}

export async function getBranchOrders(
  branchId: number,
  page = 1,
  pageSize = 20,
  paymentMethod = '',
  orderBy = '',
): Promise<KitchenOrdersPage> {
  const response = await api.get<RawOrdersResponse>(`/branches/${branchId}/orders`, {
    params: {
      page,
      pageSize,
      paymentMethod: paymentMethod || undefined,
      orderBy: orderBy || undefined,
    },
  })

  return normalizeOrdersResponse(response.data, page, pageSize)
}

export async function completeOrder(orderId: number): Promise<void> {
  await api.patch(`/orders/${orderId}/completed`)
}

export async function uncompleteOrder(orderId: number): Promise<void> {
  await api.patch(`/orders/${orderId}/uncompleted`)
}

export async function markOrderDelayed(orderId: number): Promise<void> {
  await api.patch(`/orders/${orderId}/mark-delayed`)
}

export async function cancelOrder(orderId: number): Promise<void> {
  await api.patch(`/orders/${orderId}/cancel`)
}
