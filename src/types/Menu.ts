

// Productos
export interface MenuProducts {
    totalCount: number
    page: number
    pageSize: number
    totalPages: number
    items: MenuProduct[]
}

export interface MenuProduct{
    id: number
    name: string
    price: number
    imageUrl: string | null
    availableQuantity: number
    isAvailable: boolean
}

// Platillos
export interface MenuDishes {
    totalCount: number
    page: number
    pageSize: number
    totalPages: number
    items: MenuDish[]
}

export interface MenuDish{
    id: number
    name: string
    price: number
    imageUrl: string | null
    isAvailable: boolean
}

// Combos
export interface MenuCombos {
    totalCount: number
    page: number
    pageSize: number
    totalPages: number
    items: MenuCombo[]
}

export interface MenuCombo{
    id: number
    name: string
    price: number
    imageUrl: string | null
    isAvailable: boolean
    dishes: {
        id: number
        name: string
        quantity: number
        isAvailable: boolean
    }[]
    products: {
        id: number
        name: string
        quantity: number
        isAvailable: boolean
    }[]
}

export type MenuItem = 
    | (MenuDish & { type: 'dish' })
    | (MenuProduct & { type: 'product' })
    | (MenuCombo & { type: 'combo' })
    

