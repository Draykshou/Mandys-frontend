import { api } from '@/lib/api-client'
import type { Combo } from '@/types/catalogs/CombosDtos'
import type { Dish } from '@/types/catalogs/DishesDtos'
import type { Product } from '@/types/catalogs/ProductsDtos'

type MenuResponse<T> = T[] | { items: T[] }

const getItems = <T>(data: MenuResponse<T>): T[] => Array.isArray(data) ? data : data.items

export interface MenuProduct extends Product {
  name?: string
  description: string
}

const requireBranchId = (branchId: number): number => {
  if (!Number.isInteger(branchId) || branchId <= 0) {
    throw new Error(`ID de sucursal inválido: ${branchId}`)
  }

  return branchId
}

export async function getMenuCombos(branchId: number): Promise<Combo[]> {
  const response = await api.get<MenuResponse<Combo>>(
    `/branches/${requireBranchId(branchId)}/menu/combos`,
  )
  return getItems(response.data)
}

export async function getMenuDishes(branchId: number): Promise<Dish[]> {
  const response = await api.get<MenuResponse<Dish>>(
    `/branches/${requireBranchId(branchId)}/menu/dishes`,
  )
  return getItems(response.data)
}

export async function getMenuProducts(branchId: number): Promise<MenuProduct[]> {
  const response = await api.get<MenuResponse<MenuProduct>>(
    `/branches/${requireBranchId(branchId)}/menu/products`,
  )
  return getItems(response.data)
}
