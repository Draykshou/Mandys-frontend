export interface KitchenOrderDishLine {
  dishId: number
  name: string
  quantity: number
  unitPrice: number
  subtotal: number
  products: KitchenOrderProductLine[]
}

export interface KitchenOrderComboLine {
  comboId: number
  name: string
  quantity: number
  unitPrice: number
  subtotal: number
  products: KitchenOrderProductLine[]
  dishes: KitchenOrderDishLine[]
}

export interface KitchenOrderProductLine {
  productId: number
  name: string
  quantity: number
  unitPrice: number
  subtotal: number
}

export interface KitchenOrder {
  id: number
  branchId: number
  branchName: string
  createdByUserId: number
  createdByRole: string
  customerId?: number | null
  paymentMethod: string
  cardLast4: string | null
  status: string
  isDelayed: boolean
  completedAt: Date | null
  subtotalAmount: number
  pointsSpent: number
  totalAmount: number
  pointsEarned: number
  amountPaid?: number
  changeAmount: number
  createdAt: string
  products?: KitchenOrderProductLine[]
  dishes?: KitchenOrderDishLine[]
  combos?: KitchenOrderComboLine[]
}

export interface KitchenOrdersPage {
  totalCount: number
  page: number
  pageSize: number
  totalPages: number
  items: KitchenOrder[]
}
