export interface Customer{
    id: number
    firstName: string
    fatherLastName: string
    motherLastName: string | null
    email: string
    points: number
}

export interface RegisterCustomer{
    firstName: string
    fatherLastName: string
    email: string
    password: string
    motherLastName?: string | null
}

export interface UpdateCustomer{
    firstName: string
    lastName: string
    email: string
}

export interface Customers{
    totalCount: number
    page: number
    pageSize: number
    totalPages: number
    items: Customer[]
}