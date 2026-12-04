import type { Combo } from "./CombosDtos";
import type { Dishes } from "./DishesDtos";
import type { Product } from "./ProductsDtos";


export interface Order {
  id: number;
  branchId: number;
  branchName: string;
  createdByUserId: number;
  createdByRole: string;
  customerId: number | null;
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
  products: Product;
  dishes: Dishes;
  combos: Combo;
  createdAt: string;
}

export interface Orders {
  totalCount: number
  page: number
  pageSize: number
  totalPages: number
  items: Order[]
}