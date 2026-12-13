import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm, useWatch, type FieldErrors, type FieldPath } from 'react-hook-form'
import { ApiError, ContractError } from '../api/http'
import {
  DISCIPLINES,
  LEVELS,
  WEIGHT_CLASSES,
  formatRange,
  getWeightClass,
  suggestWeightClass,
} from '../domain/weightClasses'
import { ageOn, isoDateFromToday } from '../lib/dates'
import { useCreateFighter } from '../queries/fighters'
import {
  ADULT_AGE,
  MEDICAL_CERT_VALID_DAYS,
  fighterFormSchema,
  type Fighter,
  type FighterFormInput,
  type FighterFormValues,
} from '../schemas/fighter'
import { fieldId } from '../lib/fieldId'
import { ErrorSummary } from './ErrorSummary'
import { Field } from './Field'

type FormPath = FieldPath<FighterFormInput>

const LABELS: Record<string, string> = {
  fullName: 'Nombre y apellidos',
  ringName: 'Apodo de ring',
  email: 'Email',
  phone: 'Teléfono',
  birthDate: 'Fecha de nacimiento',
  guardianConsent: 'Autorización del tutor',
  weightKg: 'Peso',
  weightClass: 'Categoría de peso',
  level: 'Nivel',
  fightsCount: 'Combates previos',
  discipline: 'Modalidad',
  medicalCertDate: 'Certificado médico',
  'emergencyContact.name': 'Contacto de emergencia',
  'emergencyContact.phone': 'Teléfono de emergencia',
  acceptsRules: 'Reglamento',
}

/**
 * Para que `reset()` vacíe de verdad un <select> o un grupo de radios en el DOM,
 * RHF necesita la cadena vacía (con `undefined` deja el valor anterior).
 * Zod rechaza '' con el mensaje propio de cada enum, así que el tipo no miente
 * en la práctica: es solo el valor "sin elegir" del control.
 */
const UNSELECTED = '' as unknown as undefined

// Los campos numéricos empiezan vacíos: RHF admite valores parciales por defecto.
const EMPTY_FORM = {
  fullName: '',
  ringName: '',
  email: '',
  phone: '',
  birthDate: '',
  guardianConsent: false,
  weightKg: UNSELECTED,
  weightClass: UNSELECTED,
  level: UNSELECTED,
  fightsCount: UNSELECTED,
  discipline: UNSELECTED,
  medicalCertDate: '',
  emergencyContact: { name: '', phone: '' },
  acceptsRules: false,
} satisfies Partial<Record<keyof FighterFormInput, unknown>>

const TODAY = isoDateFromToday(0)

/** Mensaje de error de un campo anidado (`emergencyContact.phone`). */
function getErrorMessage(errors: FieldErrors<FighterFormInput>, name: string): string | undefined {
  let node: unknown = errors
  for (const part of name.split('.')) node = (node as Record<string, unknown> | undefined)?.[part]
  return (node as { message?: string } | undefined)?.message
}

export function FighterForm() {
  const createFighter = useCreateFighter()
  const [lastCreated, setLastCreated] = useState<Fighter | null>(null)

  const {
    register,
    handleSubmit,
    control,
    setValue,
    setError,
    setFocus,
    trigger,
    reset,
    formState: { errors, submitCount },
  } = useForm<FighterFormInput, unknown, FighterFormValues>({
    resolver: zodResolver(fighterFormSchema),
    defaultValues: EMPTY_FORM,
    mode: 'onTouched',
    reValidateMode: 'onChange',
    // El foco lo gestionamos nosotros para respetar el orden visual (ver onInvalid).
    shouldFocusError: false,
  })

  // Valores observados para la ayuda contextual (no fuerzan re-render global).
  const [birthDate, weightKg, weightClass, level] = useWatch({
    control,
    name: ['birthDate', 'weightKg', 'weightClass', 'level'],
  })

  const age = /^\d{4}-\d{2}-\d{2}$/.test(birthDate ?? '') ? ageOn(birthDate) : undefined
  const isMinor = age !== undefined && age >= 16 && age < ADULT_AGE
  const suggested = suggestWeightClass(Number(weightKg))
  const showSuggestion = suggested && suggested.id !== weightClass

  const onSubmit = async ({ acceptsRules: _accepted, ...data }: FighterFormValues) => {
    setLastCreated(null)
    try {
      const created = await createFighter.mutateAsync({
        ...data,
        guardianConsent: isMinor && data.guardianConsent,
      })
      setLastCreated(created)
      reset(EMPTY_FORM)
    } catch (error) {
      // Errores de negocio del servidor (409/422) → se pintan en su campo.
      if (error instanceof ApiError) {
        const entries = Object.entries(error.fieldErrors)
        entries.forEach(([name, message]) =>
          setError(name as FormPath, { type: 'server', message }),
        )
        if (entries[0]) setFocus(entries[0][0] as FormPath)
      }
    }
  }

  // Se bloquea solo mientras viaja la petición. No se usa `busy` porque
  // también es true durante la validación, y un campo deshabilitado no puede
  // recibir el foco que RHF pone en el primer error.
  const busy = createFighter.isPending

  /** Lleva el foco al primer campo con error según el orden del formulario. */
  const onInvalid = (formErrors: FieldErrors<FighterFormInput>) => {
    const first = Object.keys(LABELS).find((name) => getErrorMessage(formErrors, name))
    if (first) setFocus(first as FormPath)
  }

  const err = (name: string) => getErrorMessage(errors, name)

  const mutationError = createFighter.error
  const generalError =
    mutationError instanceof ContractError
      ? 'Te hemos inscrito, pero el servidor respondió con datos inesperados. Revisa el listado antes de volver a intentarlo.'
      : mutationError instanceof ApiError && Object.keys(mutationError.fieldErrors).length === 0
        ? mutationError.message
        : mutationError instanceof ApiError
          ? `${mutationError.message}. Corrige los campos marcados.`
          : mutationError
            ? 'Algo ha fallado al enviar la inscripción.'
            : null

  return (
    <section className="panel" aria-labelledby="form-title">
      <h2 id="form-title">Inscríbete en la velada</h2>
      <p className="panel__intro">
        Los campos con <span aria-hidden="true">*</span>
        <span className="sr-only">asterisco</span> son obligatorios. Validamos mientras escribes, pero
        solo te avisamos de un campo cuando sales de él.
      </p>

      <div aria-live="polite" aria-atomic="true">
        {lastCreated && (
          <div className="banner banner--success" role="status">
            <strong>¡Dentro del cartel!</strong> {lastCreated.fullName}
            {lastCreated.ringName ? ` «${lastCreated.ringName}»` : ''} queda inscrito en peso{' '}
            {getWeightClass(lastCreated.weightClass).label}. Ya aparece en el listado.
          </div>
        )}
      </div>

      {generalError && (
        <div className="banner banner--error" role="alert">
          <strong>No se ha podido completar la inscripción.</strong> {generalError}
        </div>
      )}

      {submitCount > 0 && (
        <ErrorSummary errors={errors} labels={LABELS} onSelect={(n) => setFocus(n as FormPath)} />
      )}

      <form
        className="form"
        onSubmit={handleSubmit(onSubmit, onInvalid)}
        noValidate
        aria-busy={busy}
        aria-labelledby="form-title"
      >
        <fieldset disabled={busy}>
          <legend>Datos personales</legend>

          <Field id={fieldId('fullName')} label={LABELS.fullName} error={err('fullName')} required>
            {(a) => <input {...a} type="text" autoComplete="name" {...register('fullName')} />}
          </Field>

          <Field
            id={fieldId('ringName')}
            label={LABELS.ringName}
            error={err('ringName')}
            hint="Así te anunciará el speaker. Máx. 20 caracteres."
          >
            {(a) => <input {...a} type="text" maxLength={20} {...register('ringName')} />}
          </Field>

          <div className="grid-2">
            <Field id={fieldId('email')} label={LABELS.email} error={err('email')} required>
              {(a) => (
                <input {...a} type="email" autoComplete="email" inputMode="email" {...register('email')} />
              )}
            </Field>
            <Field
              id={fieldId('phone')}
              label={LABELS.phone}
              error={err('phone')}
              hint="Móvil o fijo español"
              required
            >
              {(a) => (
                <input
                  {...a}
                  type="tel"
                  autoComplete="tel"
                  placeholder="612 345 678"
                  {...register('phone', { deps: ['emergencyContact.phone'] })}
                />
              )}
            </Field>
          </div>

          <Field
            id={fieldId('birthDate')}
            label={LABELS.birthDate}
            error={err('birthDate')}
            hint={age !== undefined && age >= 0 ? `Edad: ${age} años` : 'Edad mínima: 16 años'}
            required
          >
            {(a) => (
              <input
                {...a}
                type="date"
                max={TODAY}
                autoComplete="bday"
                {...register('birthDate', { deps: ['guardianConsent'] })}
              />
            )}
          </Field>

          {isMinor && (
            <div className={`check ${err('guardianConsent') ? 'check--invalid' : ''}`}>
              <input
                id={fieldId('guardianConsent')}
                type="checkbox"
                aria-invalid={Boolean(err('guardianConsent'))}
                aria-describedby={err('guardianConsent') ? `${fieldId('guardianConsent')}-error` : undefined}
                {...register('guardianConsent')}
              />
              <label htmlFor={fieldId('guardianConsent')}>
                Tengo {age} años y cuento con la autorización firmada de mi tutor legal
              </label>
              {err('guardianConsent') && (
                <p id={`${fieldId('guardianConsent')}-error`} className="field__error">
                  <span aria-hidden="true">⚠ </span>
                  {err('guardianConsent')}
                </p>
              )}
            </div>
          )}
        </fieldset>

        <fieldset disabled={busy}>
          <legend>Perfil deportivo</legend>

          <div className="grid-2">
            <Field
              id={fieldId('weightKg')}
              label={`${LABELS.weightKg} (kg)`}
              error={err('weightKg')}
              hint={
                showSuggestion ? (
                  <>
                    Con {Number(weightKg)} kg te corresponde <strong>{suggested.label}</strong> (
                    {formatRange(suggested)}).{' '}
                    <button
                      type="button"
                      className="link-button"
                      onClick={() => {
                        setValue('weightClass', suggested.id, { shouldDirty: true, shouldTouch: true })
                        void trigger(['weightClass', 'weightKg'])
                      }}
                    >
                      Usar {suggested.label}
                    </button>
                  </>
                ) : (
                  'Peso del último pesaje, un decimal como máximo'
                )
              }
              required
            >
              {(a) => (
                <input
                  {...a}
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min={45}
                  max={130}
                  {...register('weightKg', { valueAsNumber: true })}
                />
              )}
            </Field>

            <Field
              id={fieldId('weightClass')}
              label={LABELS.weightClass}
              error={err('weightClass')}
              required
            >
              {(a) => (
                <select {...a} {...register('weightClass', { deps: ['weightKg'] })}>
                  <option value="" disabled>
                    Elige categoría…
                  </option>
                  {WEIGHT_CLASSES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label} ({formatRange(c)})
                    </option>
                  ))}
                </select>
              )}
            </Field>
          </div>

          <fieldset className="radio-group" aria-describedby={err('level') ? `${fieldId('level')}-error` : undefined}>
            <legend>
              {LABELS.level}{' '}
              <span className="field__required" aria-hidden="true">
                *
              </span>
            </legend>
            <div className="radio-group__options">
              {LEVELS.map((l, i) => (
                <label key={l.id} className="radio-card">
                  <input
                    type="radio"
                    value={l.id}
                    id={i === 0 ? fieldId('level') : undefined}
                    aria-invalid={Boolean(err('level'))}
                    {...register('level', { deps: ['fightsCount'] })}
                  />
                  <span>
                    <strong>{l.label}</strong>
                    <small>{l.hint}</small>
                  </span>
                </label>
              ))}
            </div>
            {err('level') && (
              <p id={`${fieldId('level')}-error`} className="field__error">
                <span aria-hidden="true">⚠ </span>
                {err('level')}
              </p>
            )}
          </fieldset>

          <div className="grid-2">
            <Field
              id={fieldId('fightsCount')}
              label={LABELS.fightsCount}
              error={err('fightsCount')}
              hint={
                level === 'debutante'
                  ? 'Como debutante, 0'
                  : level === 'semipro'
                    ? 'Mínimo 5'
                    : 'Combates oficiales disputados'
              }
              required
            >
              {(a) => (
                <input
                  {...a}
                  type="number"
                  inputMode="numeric"
                  step="1"
                  min={0}
                  {...register('fightsCount', { valueAsNumber: true })}
                />
              )}
            </Field>

            <Field id={fieldId('discipline')} label={LABELS.discipline} error={err('discipline')} required>
              {(a) => (
                <select {...a} {...register('discipline')}>
                  <option value="" disabled>
                    Elige modalidad…
                  </option>
                  {DISCIPLINES.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label} · {d.hint}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          </div>

          <Field
            id={fieldId('medicalCertDate')}
            label={`Fecha del ${LABELS.medicalCertDate.toLowerCase()}`}
            error={err('medicalCertDate')}
            hint={`Válido durante ${MEDICAL_CERT_VALID_DAYS} días desde su emisión`}
            required
          >
            {(a) => <input {...a} type="date" max={TODAY} {...register('medicalCertDate')} />}
          </Field>
        </fieldset>

        <fieldset disabled={busy}>
          <legend>Contacto de emergencia</legend>
          <div className="grid-2">
            <Field
              id={fieldId('emergencyContact.name')}
              label="Nombre"
              error={err('emergencyContact.name')}
              required
            >
              {(a) => <input {...a} type="text" {...register('emergencyContact.name')} />}
            </Field>
            <Field
              id={fieldId('emergencyContact.phone')}
              label="Teléfono"
              error={err('emergencyContact.phone')}
              hint="Distinto del tuyo"
              required
            >
              {(a) => <input {...a} type="tel" {...register('emergencyContact.phone')} />}
            </Field>
          </div>
        </fieldset>

        <div className={`check ${err('acceptsRules') ? 'check--invalid' : ''}`}>
          <input
            id={fieldId('acceptsRules')}
            type="checkbox"
            disabled={busy}
            aria-invalid={Boolean(err('acceptsRules'))}
            aria-describedby={err('acceptsRules') ? `${fieldId('acceptsRules')}-error` : undefined}
            {...register('acceptsRules')}
          />
          <label htmlFor={fieldId('acceptsRules')}>
            Acepto el reglamento: protecciones obligatorias (casco, bucal, coquilla y espinilleras),
            pesaje oficial la víspera y decisión inapelable del árbitro.
          </label>
          {err('acceptsRules') && (
            <p id={`${fieldId('acceptsRules')}-error`} className="field__error">
              <span aria-hidden="true">⚠ </span>
              {err('acceptsRules')}
            </p>
          )}
        </div>

        <div className="form__actions">
          <button type="submit" className="button button--primary" disabled={busy}>
            {busy ? (
              <>
                <span className="spinner" aria-hidden="true" /> Inscribiendo…
              </>
            ) : (
              'Inscribirme'
            )}
          </button>
          <button
            type="button"
            className="button button--ghost"
            disabled={busy}
            onClick={() => {
              reset(EMPTY_FORM)
              createFighter.reset()
              setLastCreated(null)
            }}
          >
            Vaciar formulario
          </button>
        </div>
      </form>
    </section>
  )
}
