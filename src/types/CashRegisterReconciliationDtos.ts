export interface CashRegisterReconciliation {
  id: number
  branchId: number
  userId: number
  expectedAmount: number
  countedAmount: number
  discrepancy: number
  hasDiscrepancy: boolean
  status: string
  reason: string | null
  adjustmentTransactionId: number | null
  resolvedAt: string | null
  createdAt: string
}
