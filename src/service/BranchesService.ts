import { api } from "@/lib/api-client"
import type { CreateBranch, Branch, Branches, UpdateBranch } from "@/types/catalogs/BranchesDtos"

export async function getBranches(
    page = 1,
    pageSize = 20,
    search = '',
    orderBy = '',
    warehouseOnly: null | boolean = null
) {
    const response = await api.get<Branches>('/branches', {
        params: {
            page,
            pageSize,
            search: search || undefined,
            orderBy,
            warehouseOnly,
        }
    })
    console.debug('Respuesta cruda de GET /branches:', response.data)
    return response.data
}

export async function postBranch(payload: CreateBranch): Promise<Branch> {
    const response = await api.post<Branch>("/branches", payload)
    return response.data
}

export async function putBranch(id: number, payload: UpdateBranch): Promise<Branch> {
    const response = await api.put<Branch>(`/branches/${id}`, payload)
    return response.data
}

export async function deleteBranch(id: number): Promise<void> {
    await api.delete(`/branches/${id}`)
}
