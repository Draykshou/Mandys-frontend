import { api } from "@/lib/api-client"
import type { Customer, Customers, RegisterCustomer, UpdateCustomer } from "@/types/catalogs/CustomersDtos"

export async function getCustomers(
    page = 1,
    pageSize = 20,
    search = '',
    email = '',
    orderBy = ''
) {
    const response = await api.get<Customers>('/customers', {
        params: {
            page,
            pageSize,
            search: search || undefined,
            email: email || undefined,
            orderBy,
        }
    })
    return response.data
}

export async function postCustomer(payload: RegisterCustomer): Promise<Customer> {
    const response = await api.post<Customer>("/customers", payload)
    return response.data
}

export async function putCustomer(id: number, payload: UpdateCustomer): Promise<Customer> {
    const response = await api.put<Customer>(`/customers/${id}`, payload)
    return response.data
}

export async function deleteCustomer(id: number): Promise<void> {
    await api.delete(`/customers/${id}`)
}
