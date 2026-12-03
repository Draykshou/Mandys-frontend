import { api } from "@/lib/api-client"

import type { MenuProducts, MenuDishes, MenuCombos } from "@/types/Menu"


// Productos
export async function getMenuProducts(branchId: number, page = 1, pageSize = 20, search = '', orderBy = '') {
  const response = await api.get<MenuProducts>(`/branches/${branchId}/menu/products`,
    {
      params: {
        page,
        pageSize,
        search: search || undefined,
        orderBy,
      }
    }
  )

  return response.data
}


// Platillos
export async function getMenuDishes(branchId: number, page = 1, pageSize = 20, search = '', orderBy = '') {
  const response = await api.get<MenuDishes>(`/branches/${branchId}/menu/dishes`,
    {
      params: {
        page,
        pageSize,
        search: search || undefined,
        orderBy,
      }
    }
  )

  return response.data
}


// Combos
export async function getMenuCombos(branchId: number, page = 1, pageSize = 20, search = '', orderBy = '') {
  const response = await api.get<MenuCombos>(`/branches/${branchId}/menu/combos`,
    {
      params: {
        page,
        pageSize,
        search: search || undefined,
        orderBy,
      }
    }
  )

  return response.data
}