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
  cardPayment: {
    cardNumber: string;
    cardHolder: string;
    expiryDate: string;
    cvv: string;
  };
  customerId: number | null;
  pointsToSpend: number | null;
  amountPaid: number | null;
}