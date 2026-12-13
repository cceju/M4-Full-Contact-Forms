import { z } from 'zod'
import { WEIGHT_CLASS_IDS, type WeightClassId } from '../domain/weightClasses'
import { fighterSchema, type Fighter, type NewFighter } from '../schemas/fighter'
import { parseOrThrow, request } from './http'

export type FighterFilters = { weightClass?: WeightClassId }

/** Sobre de la respuesta del listado. Los elementos se validan uno a uno. */
const listEnvelopeSchema = z.object({
  data: z.array(z.unknown()),
  total: z.number().int().nonnegative(),
})

export const statsSchema = z.object({
  total: z.number().int().nonnegative(),
  byClass: z.record(z.enum(WEIGHT_CLASS_IDS), z.number().int().nonnegative()),
})
export type FighterStats = z.infer<typeof statsSchema>

export type RejectedRecord = {
  index: number
  raw: unknown
  issues: { path: string; message: string }[]
}

export type FighterList = {
  fighters: Fighter[]
  /** Registros que llegaron del API pero no cumplen el contrato (bonus). */
  rejected: RejectedRecord[]
  total: number
}

/**
 * GET /fighters
 *
 * Dos niveles de validación:
 * 1. Si el sobre ({ data, total }) es inválido → ContractError (la query falla).
 * 2. Cada púgil se valida con `fighterSchema.safeParse`. Los corruptos se
 *    apartan en `rejected` en lugar de tumbar todo el listado: un registro
 *    roto no debería impedir ver los otros 20.
 */
export async function fetchFighters(
  filters: FighterFilters = {},
  signal?: AbortSignal,
): Promise<FighterList> {
  const params = new URLSearchParams()
  if (filters.weightClass) params.set('weightClass', filters.weightClass)
  const qs = params.size ? `?${params}` : ''

  const body = await request(`/fighters${qs}`, { signal })
  const envelope = parseOrThrow(listEnvelopeSchema, body, 'GET /fighters')

  const fighters: Fighter[] = []
  const rejected: RejectedRecord[] = []
  envelope.data.forEach((raw, index) => {
    const result = fighterSchema.safeParse(raw)
    if (result.success) {
      fighters.push(result.data)
    } else {
      rejected.push({
        index,
        raw,
        issues: result.error.issues.map((i) => ({
          path: i.path.join('.') || '(raíz)',
          message: i.message,
        })),
      })
    }
  })

  if (rejected.length > 0 && import.meta.env.MODE !== 'test') {
    console.warn('[contrato] registros descartados en GET /fighters', rejected)
  }

  return { fighters, rejected, total: envelope.total }
}

export async function fetchStats(signal?: AbortSignal): Promise<FighterStats> {
  const body = await request('/fighters/stats', { signal })
  return parseOrThrow(statsSchema, body, 'GET /fighters/stats')
}

/** POST /fighters: si el servidor devuelve algo fuera de contrato, se lanza ContractError. */
export async function createFighter(data: NewFighter): Promise<Fighter> {
  const body = await request('/fighters', { method: 'POST', body: JSON.stringify(data) })
  return parseOrThrow(fighterSchema, body, 'POST /fighters')
}

export async function deleteFighter(id: string): Promise<void> {
  await request(`/fighters/${encodeURIComponent(id)}`, { method: 'DELETE' })
}
