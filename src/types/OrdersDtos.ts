export interface OrderProductLine {
  productId: number
  name: string
  quantity: number
  unitPrice: number
  subtotal: number
}

export interface OrderDishLine {
  dishId: number
  name: string
  quantity: number
  unitPrice: number
  subtotal: number
}

export interface OrderComboLine {
  comboId: number
  name: string
  quantity: number
  unitPrice: number
  subtotal: number
}

export interface Order {
  id: number;
  branchId: number;
  branchName: string;
  createdByUserId: number;
  createdByUserName: string;
  createdByRole: string;
  customerId: number | null;
  customerName: string | null;
  paymentMethod: string;
  cardLast4: string | null;
  status: string;
  completedAt: string | null;
  subtotalAmount: number;
  pointsSpent: number;
  totalAmount: number;
  pointsEarned: number;
  amountPaid: number | null;
  changeAmount: number | null;
  products: OrderProductLine[]
  dishes: OrderDishLine[]
  combos: OrderComboLine[]
  createdAt: string;
}

export interface Orders {
  totalCount: number
  page: number
  pageSize: number
  totalPages: number
  items: Order[]
}