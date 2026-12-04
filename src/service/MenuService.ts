import { api } from '@/lib/api-client'

import type { MenuProducts, MenuDishes, MenuCombos } from "@/types/Menu"

type MenuResponse<T> = T[] | { items: T[] }

const getItems = <T>(data: MenuResponse<T>): T[] => Array.isArray(data) ? data : data.items

export interface MenuComboLine {
  id: number
  name: string
  quantity: number
  isAvailable: boolean
}

export interface MenuCombo {
  id: number
  name: string
  price: number
  imageUrl: string | null
  dishes: MenuComboLine[]
  products: MenuComboLine[]
}

export interface MenuDish {
  id: number
  name: string
  price: number
  imageUrl: string | null
}

export interface MenuProduct {
  id: number
  name: string
  price: number
  imageUrl: string | null
  description?: string
}

const requireBranchId = (branchId: number): number => {
  if (!Number.isInteger(branchId) || branchId <= 0) {
    throw new Error(`ID de sucursal inválido: ${branchId}`)
  }

  return branchId
}

export async function getMenuCombos(branchId: number): Promise<MenuCombo[]> {
  const response = await api.get<MenuResponse<MenuCombo>>(
    `/branches/${requireBranchId(branchId)}/menu/combos`,
  )
  return getItems(response.data)
}

export async function getMenuDishes(branchId: number): Promise<MenuDish[]> {
  const response = await api.get<MenuResponse<MenuDish>>(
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
