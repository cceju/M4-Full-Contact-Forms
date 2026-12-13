import { keepPreviousData, queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createFighter,
  deleteFighter,
  fetchFighters,
  fetchStats,
  type FighterFilters,
} from '../api/fighters'
import { ApiError } from '../api/http'
import { fighterKeys } from './fighterKeys'

export const fightersQuery = (filters: FighterFilters) =>
  queryOptions({
    queryKey: fighterKeys.list(filters),
    queryFn: ({ signal }) => fetchFighters(filters, signal),
  })

export const statsQuery = () =>
  queryOptions({
    queryKey: fighterKeys.stats(),
    queryFn: ({ signal }) => fetchStats(signal),
  })

export function useFighters(filters: FighterFilters) {
  return useQuery({
    ...fightersQuery(filters),
    // Al cambiar de filtro se sigue viendo la lista anterior mientras carga.
    placeholderData: keepPreviousData,
  })
}

export function useFighterStats() {
  return useQuery(statsQuery())
}

export function useCreateFighter() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createFighter,
    // Se devuelve la promesa para que la mutación siga "pending" hasta que
    // el listado y las estadísticas se hayan refrescado.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: fighterKeys.all }),
  })
}

export function useDeleteFighter() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: deleteFighter,
    onSettled: () => queryClient.invalidateQueries({ queryKey: fighterKeys.all }),
  })
}

/** Reintentos: no tiene sentido reintentar un 4xx ni un fallo de contrato. */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false
  if (error instanceof ApiError || error instanceof TypeError) return failureCount < 2
  return false
}
