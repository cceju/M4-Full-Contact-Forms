import { HttpResponse, http } from 'msw'
import { describe, expect, it } from 'vitest'
import { chaos } from '../mocks/chaos'
import { CORRUPT_RECORD, seedFighters } from '../mocks/db'
import { server } from '../test/server'
import { createFighter, fetchFighters, fetchStats } from './fighters'
import { ApiError, ContractError } from './http'

describe('fetchFighters: validación de la respuesta con safeParse (bonus)', () => {
  it('devuelve los púgiles válidos', async () => {
    const result = await fetchFighters()
    expect(result.fighters).toHaveLength(seedFighters().length)
    expect(result.rejected).toHaveLength(0)
  })

  it('atrapa un registro corrupto y conserva el resto del listado', async () => {
    chaos.set({ corruptRecord: true })

    const result = await fetchFighters()

    expect(result.fighters).toHaveLength(seedFighters().length)
    expect(result.fighters.map((f) => f.id)).not.toContain(CORRUPT_RECORD.id)
    expect(result.rejected).toHaveLength(1)

    const paths = result.rejected[0].issues.map((i) => i.path)
    expect(paths).toEqual(
      expect.arrayContaining([
        'id',
        'createdAt',
        'email',
        'birthDate',
        'guardianConsent',
        'weightKg',
        'weightClass',
        'emergencyContact',
      ]),
    )
  })

  it('lanza ContractError si el sobre de la respuesta no es el esperado', async () => {
    chaos.set({ brokenEnvelope: true })
    await expect(fetchFighters()).rejects.toBeInstanceOf(ContractError)
  })

  it('aplica también las reglas de negocio invariantes a lo que llega del API', async () => {
    const [first] = seedFighters()
    server.use(
      http.get('/api/fighters', () =>
        // Tipos correctos, pero 95 kg no es peso pluma: dato incoherente.
        HttpResponse.json({ data: [{ ...first, weightKg: 95 }], total: 1 }),
      ),
    )
    const result = await fetchFighters()
    expect(result.fighters).toHaveLength(0)
    expect(result.rejected[0].issues[0]).toMatchObject({ path: 'weightKg' })
  })
})

describe('otros endpoints', () => {
  it('fetchStats valida el recuento por categoría', async () => {
    const stats = await fetchStats()
    expect(stats.total).toBe(seedFighters().length)
    expect(stats.byClass.pluma).toBe(1)
  })

  it('createFighter rechaza una respuesta 201 fuera de contrato', async () => {
    server.use(http.post('/api/fighters', () => HttpResponse.json({ ok: true }, { status: 201 })))
    const { id: _id, createdAt: _c, ...newFighter } = seedFighters()[0]
    await expect(createFighter({ ...newFighter, email: 'otra@example.com' })).rejects.toBeInstanceOf(
      ContractError,
    )
  })

  it('createFighter traduce un 409 en errores por campo', async () => {
    const { id: _id, createdAt: _c, ...duplicate } = seedFighters()[0]
    const error = await createFighter(duplicate).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).status).toBe(409)
    expect((error as ApiError).fieldErrors.email).toMatch(/ya hay un púgil/i)
  })
})
