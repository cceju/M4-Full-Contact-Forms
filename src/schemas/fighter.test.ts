import { describe, expect, it } from 'vitest'
import { isoDateFromToday, toIsoDate } from '../lib/dates'
import { fighterFormSchema, fighterSchema, type FighterFormValues } from './fighter'

function yearsAgo(years: number, extraDays = 0): string {
  const d = new Date()
  d.setFullYear(d.getFullYear() - years)
  d.setDate(d.getDate() - extraDays)
  return toIsoDate(d)
}

const valid: FighterFormValues = {
  fullName: 'Lucía Ramos Vidal',
  ringName: 'La Tormenta',
  email: 'lucia@example.com',
  phone: '612 345 678',
  birthDate: yearsAgo(24),
  guardianConsent: false,
  weightKg: 59.4,
  weightClass: 'pluma',
  level: 'amateur',
  fightsCount: 3,
  discipline: 'low-kick',
  medicalCertDate: isoDateFromToday(-30),
  emergencyContact: { name: 'Marta Vidal', phone: '699 111 222' },
  acceptsRules: true,
}

function issuesFor(data: unknown) {
  const result = fighterFormSchema.safeParse(data)
  if (result.success) return {}
  return Object.fromEntries(result.error.issues.map((i) => [i.path.join('.'), i.message]))
}

describe('fighterFormSchema', () => {
  it('acepta una inscripción correcta', () => {
    expect(fighterFormSchema.safeParse(valid).success).toBe(true)
  })

  it('devuelve mensajes propios en español', () => {
    const issues = issuesFor({ ...valid, email: 'no-es-un-email', fullName: 'Lucía' })
    expect(issues.email).toMatch(/email válido/)
    expect(issues.fullName).toBe('Escribe nombre y al menos un apellido')
  })

  it('exige que el peso encaje en la categoría elegida', () => {
    const issues = issuesFor({ ...valid, weightKg: 71, weightClass: 'pluma' })
    expect(issues.weightKg).toMatch(/no das el peso Pluma/)
  })

  it('admite un decimal pero no más', () => {
    expect(issuesFor({ ...valid, weightKg: 59.45 }).weightKg).toMatch(/un decimal/)
  })

  it('pide autorización del tutor solo a menores de edad', () => {
    const minor = { ...valid, birthDate: yearsAgo(17) }
    expect(issuesFor(minor).guardianConsent).toMatch(/tutor legal/)
    expect(fighterFormSchema.safeParse({ ...minor, guardianConsent: true }).success).toBe(true)
  })

  it('rechaza a menores de 16 años', () => {
    expect(issuesFor({ ...valid, birthDate: yearsAgo(15) }).birthDate).toMatch(/edad mínima/)
  })

  it('cruza nivel y número de combates', () => {
    expect(issuesFor({ ...valid, level: 'debutante', fightsCount: 2 }).fightsCount).toMatch(
      /debutante/i,
    )
    expect(issuesFor({ ...valid, level: 'semipro', fightsCount: 4 }).fightsCount).toMatch(/5 combates/)
  })

  it('rechaza un certificado médico caducado o con fecha futura', () => {
    expect(issuesFor({ ...valid, medicalCertDate: isoDateFromToday(-400) }).medicalCertDate).toMatch(
      /caducado/,
    )
    expect(issuesFor({ ...valid, medicalCertDate: isoDateFromToday(3) }).medicalCertDate).toMatch(
      /futura/,
    )
  })

  it('no deja usar tu propio teléfono como contacto de emergencia', () => {
    const issues = issuesFor({
      ...valid,
      phone: '+34 612345678',
      emergencyContact: { name: 'Yo mismo', phone: '612 345 678' },
    })
    expect(issues['emergencyContact.phone']).toMatch(/propio teléfono/)
  })

  it('obliga a aceptar el reglamento', () => {
    expect(issuesFor({ ...valid, acceptsRules: false }).acceptsRules).toMatch(/reglamento/)
  })

  it('trata el NaN de un input numérico vacío como campo obligatorio', () => {
    expect(issuesFor({ ...valid, weightKg: Number.NaN }).weightKg).toBe('Indica tu peso en kg')
  })
})

describe('fighterSchema (contrato del API)', () => {
  const { acceptsRules: _omit, ...rest } = valid
  const fromApi = {
    ...rest,
    id: '3f1c2b9a-7d4e-4c1a-9b2f-1a2b3c4d5e6f',
    createdAt: '2026-11-02T18:30:00.000Z',
  }

  it('acepta un registro bien formado', () => {
    expect(fighterSchema.safeParse(fromApi).success).toBe(true)
  })

  it('no aplica reglas que dependen de la fecha actual', () => {
    // Un certificado que caducó después de inscribirse no convierte el dato en corrupto.
    expect(
      fighterSchema.safeParse({ ...fromApi, medicalCertDate: isoDateFromToday(-500) }).success,
    ).toBe(true)
  })

  it('detecta tipos incorrectos y reglas de negocio rotas', () => {
    const result = fighterSchema.safeParse({ ...fromApi, weightKg: '59,4', id: 42 })
    expect(result.success).toBe(false)
    const paths = result.error!.issues.map((i) => i.path.join('.'))
    expect(paths).toEqual(expect.arrayContaining(['weightKg', 'id']))
  })
})
