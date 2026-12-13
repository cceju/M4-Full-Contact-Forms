import { HttpResponse, delay, http } from 'msw'
import { WEIGHT_CLASS_IDS, type WeightClassId } from '../domain/weightClasses'
import { fighterFieldsSchema, normalizePhone, type Fighter } from '../schemas/fighter'
import { chaos } from './chaos'
import { CORRUPT_RECORD, db } from './db'

type Row = Partial<Fighter> & Record<string, unknown>

const latency = () => delay(chaos.get().latencyMs)

export const handlers = [
  http.get('/api/fighters/stats', async () => {
    await latency()
    const rows = db.all() as Row[]
    const byClass = Object.fromEntries(WEIGHT_CLASS_IDS.map((id) => [id, 0])) as Record<
      WeightClassId,
      number
    >
    for (const r of rows) {
      if (r.weightClass && r.weightClass in byClass) byClass[r.weightClass] += 1
    }
    return HttpResponse.json({ total: rows.length, byClass })
  }),

  http.get('/api/fighters', async ({ request }) => {
    await latency()
    const weightClass = new URL(request.url).searchParams.get('weightClass')
    let rows = db.all() as Row[]
    if (weightClass) rows = rows.filter((r) => r.weightClass === weightClass)

    const { corruptRecord, brokenEnvelope } = chaos.get()
    const data: unknown[] = corruptRecord && !weightClass ? [...rows, CORRUPT_RECORD] : rows

    if (brokenEnvelope) return HttpResponse.json({ items: data, count: String(data.length) })
    return HttpResponse.json({ data, total: data.length })
  }),

  http.post('/api/fighters', async ({ request }) => {
    await latency()

    if (chaos.get().failNextCreate) {
      chaos.set({ failNextCreate: false })
      return HttpResponse.json(
        { message: 'El servidor de inscripciones no responde. Inténtalo de nuevo.' },
        { status: 500 },
      )
    }

    // El servidor también valida: nunca confíes solo en el cliente.
    const parsed = fighterFieldsSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) {
      const fieldErrors = Object.fromEntries(
        parsed.error.issues.map((i) => [i.path.join('.'), i.message]),
      )
      return HttpResponse.json(
        { message: 'Revisa los datos de la inscripción', fieldErrors },
        { status: 422 },
      )
    }

    const body = parsed.data
    const rows = db.all() as Row[]
    const fieldErrors: Record<string, string> = {}
    if (rows.some((r) => String(r.email).toLowerCase() === body.email.toLowerCase())) {
      fieldErrors.email = 'Ya hay un púgil inscrito con este email'
    }
    if (rows.some((r) => typeof r.phone === 'string' && normalizePhone(r.phone) === normalizePhone(body.phone))) {
      fieldErrors.phone = 'Este teléfono ya está inscrito en la velada'
    }
    if (Object.keys(fieldErrors).length > 0) {
      return HttpResponse.json(
        { message: 'Ya existe una inscripción con esos datos', fieldErrors },
        { status: 409 },
      )
    }

    const created: Fighter = {
      ...body,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    }
    db.insert(created)
    return HttpResponse.json(created, { status: 201 })
  }),

  http.delete('/api/fighters/:id', async ({ params }) => {
    await latency()
    const removed = db.remove(String(params.id))
    if (!removed) {
      return HttpResponse.json({ message: 'Esa inscripción ya no existe' }, { status: 404 })
    }
    return new HttpResponse(null, { status: 204 })
  }),
]
