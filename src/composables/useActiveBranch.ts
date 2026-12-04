import { ref, readonly } from 'vue'
import { getBranches } from '@/service/BranchesService'
import type { Branch } from '@/types/catalogs/BranchesDtos'

const STORAGE_KEY = 'mandys.activeBranchId'

const readStoredBranchId = (): number | null => {
  try {
    const storedId = localStorage.getItem(STORAGE_KEY)
    if (!storedId) return null

    const branchId = Number(storedId)
    return Number.isInteger(branchId) && branchId > 0 ? branchId : null
  } catch (error) {
    console.error('No se pudo leer la sucursal guardada:', error)
    return null
  }
}

const branches = ref<Branch[]>([])
const selectedBranchId = ref<number | null>(readStoredBranchId())
const loadingBranches = ref(false)
const branchLoadError = ref('')

const saveBranchId = (branchId: number | null) => {
  try {
    if (branchId === null) {
      localStorage.removeItem(STORAGE_KEY)
    } else {
      localStorage.setItem(STORAGE_KEY, String(branchId))
    }
  } catch (error) {
    console.error('No se pudo guardar la sucursal seleccionada:', error)
  }
}

const loadBranches = async (preferredBranchId?: number) => {
  loadingBranches.value = true
  branchLoadError.value = ''

  try {
    const firstPage = await getBranches(1, 40)
    const allBranches = [...firstPage.items]

    for (let page = 2; page <= firstPage.totalPages; page += 1) {
      const nextPage = await getBranches(page, 40)
      allBranches.push(...nextPage.items)
    }

    branches.value = allBranches

    const hasPreferredBranchId =
      typeof preferredBranchId === 'number' &&
      Number.isInteger(preferredBranchId) &&
      preferredBranchId > 0
    const preferredBranch = allBranches.find((branch) => branch.id === preferredBranchId)
    const savedBranch = allBranches.find((branch) => branch.id === selectedBranchId.value)
    const initialBranch =
      (hasPreferredBranchId ? preferredBranch : undefined) ??
      savedBranch ??
      allBranches[0]

    selectedBranchId.value = initialBranch?.id ?? null
    saveBranchId(selectedBranchId.value)
  } catch (error) {
    branchLoadError.value = 'No se pudieron cargar las sucursales. Intenta nuevamente.'
    throw error
  } finally {
    loadingBranches.value = false
  }
}

const selectBranch = (branchId: number | null) => {
  if (branchId !== null && !branches.value.some((branch) => branch.id === branchId)) {
    throw new Error(`La sucursal ${branchId} no está disponible.`)
  }

  selectedBranchId.value = branchId
  saveBranchId(branchId)
}

export default function useActiveBranch() {
  return {
    branches: readonly(branches),
    selectedBranchId: readonly(selectedBranchId),
    loadingBranches: readonly(loadingBranches),
    branchLoadError: readonly(branchLoadError),
    loadBranches,
    selectBranch,
  }
}
