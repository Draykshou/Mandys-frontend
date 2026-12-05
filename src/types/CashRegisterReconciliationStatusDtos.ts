export interface CashRegisterReconciliationStatus {
  branchId: number
  userId: number
  needsReconciliation: boolean
  unreconciledOrdersCount: number
  lastReconciliationAt: string | null
}
