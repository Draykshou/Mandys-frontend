export interface OrderRequest {
  products: {
    productId: number;
    quantity: number;
  }[];
  dishes: {
    dishId: number;
    quantity: number;
  }[];
  combos: {
    comboId: number;
    quantity: number;
  }[];
  customerId: number | null;
  pointsToSpend: number | null;
  amountPaid: number | null;
  employeeDiscountCode: string | null
}

export interface Orders {
    totalCount: number
    page: number
    pageSize: number
    totalPages: number
    items: Order[]
}

export interface Order {
    id: number
    branchId: number
    branchName: string
    createdByUserId: number
    createByUserName: string
    createdByRole: string
    customerId: number | null
    customerName: string
    status: string
    isDelayed: boolean
    completedAt: string | null
    subtotalAmount: number
    discountPercentage: number
    discountAmount: number
    pointsSpent: number
    totalAmount: number
    pointsEarned: number
    amountPaid: number
    changeAmount: number
    products: {
        productId: number
        name: string
        quantity: number
        unitPrice: number
        subtotal: number
    }[]
    dishes: {
        dishId: number
        name: string
        quantity: number
        unitPrice: number
        subtotal: number
    }[]
    combos: {
        comboId: number
        name: string
        quantity: number
        unitPrice: number
        subtotal: number
    }[]
    createdAt: string
}