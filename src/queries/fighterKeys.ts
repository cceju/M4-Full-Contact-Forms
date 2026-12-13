import type { FighterFilters } from '../api/fighters'

/**
 * Fábrica de query keys (patrón recomendado por TanStack Query).
 *
 *   ['fighters']                              → todo lo de púgiles
 *   ['fighters', 'list']                      → todos los listados
 *   ['fighters', 'list', { weightClass }]     → un listado filtrado
 *   ['fighters', 'stats']                     → recuento por categoría
 *
 * Al ser jerárquicas, invalidar `fighterKeys.all` refresca listados y
 * estadísticas a la vez, y `fighterKeys.lists()` solo los listados.
 */
export const fighterKeys = {
  all: ['fighters'] as const,
  lists: () => [...fighterKeys.all, 'list'] as const,
  list: (filters: FighterFilters) => [...fighterKeys.lists(), filters] as const,
  stats: () => [...fighterKeys.all, 'stats'] as const,
}
