import { api } from "@/lib/api-client"
import type { EmployeeDiscount } from "@/types/EmployeeDiscount"

export async function getEmployeeDiscountCode() : Promise<EmployeeDiscount> {
    const response = await api.get("/employee-discount-code")
    return response.data
}