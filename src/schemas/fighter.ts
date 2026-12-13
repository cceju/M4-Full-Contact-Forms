import { z } from 'zod'
import {
  DISCIPLINE_IDS,
  LEVEL_IDS,
  MAX_WEIGHT_KG,
  MIN_WEIGHT_KG,
  WEIGHT_CLASS_IDS,
  formatRange,
  getWeightClass,
  isWeightInClass,
} from '../domain/weightClasses'
import { ageOn, daysSince } from '../lib/dates'

/**
 * Única fuente de verdad de la validación.
 *
 * - `fighterFieldsSchema`: forma y reglas de cada campo por separado.
 * - `invariantRules`: reglas entre campos que SIEMPRE deben cumplirse,
 *   también en los datos que devuelve el API (bonus).
 * - `registrationRules`: reglas que dependen de "hoy" (edad, certificado).
 *   Solo tienen sentido en el momento de inscribirse: un registro guardado
 *   hace meses no es "corrupto" porque su certificado haya caducado después.
 *
 * Los tipos de TypeScript salen de aquí con `z.infer`; no se escriben a mano.
 */

// Mensajes por defecto de Zod en español para cualquier caso no cubierto
// por un mensaje propio (p. ej. tipos inesperados en la respuesta del API).
z.config(z.locales.es())

export const MIN_AGE = 16
export const ADULT_AGE = 18
export const MAX_AGE = 45
export const MEDICAL_CERT_VALID_DAYS = 365

const SPANISH_PHONE = /^(\+34 ?)?[6789]\d{2} ?\d{3} ?\d{3}$/
const PERSON_NAME = /^[\p{L}][\p{L}' .-]*$/u
const RING_NAME = /^[\p{L}\p{N} '.-]*$/u

/** Normaliza un teléfono para poder compararlo (sin espacios ni prefijo). */
export function normalizePhone(phone: string): string {
  return phone.replace(/\s+/g, '').replace(/^\+34/, '')
}

const phoneSchema = z
  .string()
  .trim()
  .min(1, 'El teléfono es obligatorio')
  .regex(SPANISH_PHONE, 'Teléfono español no válido (ej. 612 345 678)')

const isoDateSchema = (requiredMsg: string) =>
  z
    .string()
    .min(1, requiredMsg)
    .pipe(z.iso.date({ error: 'Fecha no válida' }))

export const fighterFieldsSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(1, 'Dinos cómo te llamas')
    .max(60, 'Máximo 60 caracteres')
    .regex(PERSON_NAME, 'Solo letras, espacios, apóstrofos y guiones')
    .refine((v) => v.split(/\s+/).length >= 2, {
      error: 'Escribe nombre y al menos un apellido',
    }),
  ringName: z
    .string()
    .trim()
    .max(20, 'El apodo no puede pasar de 20 caracteres')
    .regex(RING_NAME, 'El apodo solo admite letras, números, espacios y guiones'),
  email: z.email({ error: 'Introduce un email válido (ej. nombre@dominio.com)' }),
  phone: phoneSchema,
  birthDate: isoDateSchema('Indica tu fecha de nacimiento'),
  guardianConsent: z.boolean({ error: 'La autorización debe ser sí o no' }),
  weightKg: z
    .number({ error: 'Indica tu peso en kg' })
    .min(MIN_WEIGHT_KG, `El peso mínimo para competir es ${MIN_WEIGHT_KG} kg`)
    .max(MAX_WEIGHT_KG, `El peso máximo admitido es ${MAX_WEIGHT_KG} kg`)
    .multipleOf(0.1, 'Usa como mucho un decimal (ej. 71.4)'),
  weightClass: z.enum(WEIGHT_CLASS_IDS, { error: 'Elige una categoría de peso' }),
  level: z.enum(LEVEL_IDS, { error: 'Elige tu nivel' }),
  fightsCount: z
    .number({ error: 'Indica cuántos combates has hecho (0 si ninguno)' })
    .int('Tiene que ser un número entero')
    .min(0, 'No puede ser negativo')
    .max(80, '¿Más de 80 combates? Eso ya es profesional'),
  discipline: z.enum(DISCIPLINE_IDS, { error: 'Elige una modalidad' }),
  medicalCertDate: isoDateSchema('Indica la fecha del certificado médico'),
  emergencyContact: z.object({
    name: z
      .string()
      .trim()
      .min(2, 'Indica el nombre del contacto de emergencia')
      .max(60, 'Máximo 60 caracteres')
      .regex(PERSON_NAME, 'Solo letras, espacios, apóstrofos y guiones'),
    phone: phoneSchema,
  }, { error: 'Falta el contacto de emergencia' }),
})

type FighterFields = z.infer<typeof fighterFieldsSchema>

/** Reglas entre campos que también deben cumplir los datos del servidor. */
export function invariantRules(
  data: Omit<FighterFields, 'birthDate' | 'medicalCertDate'>,
  ctx: z.RefinementCtx,
): void {
  if (!isWeightInClass(data.weightKg, data.weightClass)) {
    const c = getWeightClass(data.weightClass)
    ctx.addIssue({
      code: 'custom',
      path: ['weightKg'],
      message: `Con ${data.weightKg} kg no das el peso ${c.label} (${formatRange(c)})`,
    })
  }

  if (data.level === 'debutante' && data.fightsCount > 0) {
    ctx.addIssue({
      code: 'custom',
      path: ['fightsCount'],
      message: 'Un debutante no puede tener combates previos: elige "Amateur"',
    })
  }
  if (data.level === 'amateur' && data.fightsCount < 1) {
    ctx.addIssue({
      code: 'custom',
      path: ['fightsCount'],
      message: 'Para "Amateur" necesitas al menos 1 combate; si no, eres debutante',
    })
  }
  if (data.level === 'semipro' && data.fightsCount < 5) {
    ctx.addIssue({
      code: 'custom',
      path: ['fightsCount'],
      message: 'Semiprofesional exige 5 combates o más',
    })
  }

  if (normalizePhone(data.emergencyContact.phone) === normalizePhone(data.phone)) {
    ctx.addIssue({
      code: 'custom',
      path: ['emergencyContact', 'phone'],
      message: 'El contacto de emergencia no puede ser tu propio teléfono',
    })
  }
}

/** Reglas que dependen de la fecha actual: solo al inscribirse. */
export function registrationRules(
  data: Pick<FighterFields, 'birthDate' | 'guardianConsent' | 'medicalCertDate'>,
  ctx: z.RefinementCtx,
  now: Date = new Date(),
): void {
  const age = ageOn(data.birthDate, now)
  if (age < MIN_AGE) {
    ctx.addIssue({
      code: 'custom',
      path: ['birthDate'],
      message: `La edad mínima para competir es ${MIN_AGE} años (tienes ${Math.max(age, 0)})`,
    })
  } else if (age > MAX_AGE) {
    ctx.addIssue({
      code: 'custom',
      path: ['birthDate'],
      message: `La categoría amateur admite hasta ${MAX_AGE} años`,
    })
  } else if (age < ADULT_AGE && !data.guardianConsent) {
    ctx.addIssue({
      code: 'custom',
      path: ['guardianConsent'],
      message: 'Eres menor de edad: necesitamos la autorización de tu tutor legal',
    })
  }

  const days = daysSince(data.medicalCertDate, now)
  if (days < 0) {
    ctx.addIssue({
      code: 'custom',
      path: ['medicalCertDate'],
      message: 'El certificado no puede tener fecha futura',
    })
  } else if (days > MEDICAL_CERT_VALID_DAYS) {
    ctx.addIssue({
      code: 'custom',
      path: ['medicalCertDate'],
      message: `Certificado caducado: debe tener menos de ${MEDICAL_CERT_VALID_DAYS} días`,
    })
  }
}

/** Esquema del formulario de inscripción (lo usa zodResolver). */
export const fighterFormSchema = fighterFieldsSchema
  .extend({
    acceptsRules: z.boolean().refine((v) => v, {
      error: 'Tienes que aceptar el reglamento de la velada',
    }),
  })
  .superRefine((data, ctx) => {
    invariantRules(data, ctx)
    registrationRules(data, ctx)
  })

export type FighterFormValues = z.infer<typeof fighterFormSchema>
export type FighterFormInput = z.input<typeof fighterFormSchema>

/** Lo que se envía al API: el formulario sin la casilla de reglamento. */
export type NewFighter = Omit<FighterFormValues, 'acceptsRules'>

/** Contrato de un púgil tal y como lo devuelve el API (bonus: safeParse). */
export const fighterSchema = fighterFieldsSchema
  .extend({
    id: z.uuid({ error: 'id debe ser un UUID' }),
    createdAt: z.iso.datetime({ error: 'createdAt debe ser una fecha ISO' }),
  })
  .superRefine(invariantRules)

export type Fighter = z.infer<typeof fighterSchema>
