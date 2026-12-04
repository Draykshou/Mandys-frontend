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
}