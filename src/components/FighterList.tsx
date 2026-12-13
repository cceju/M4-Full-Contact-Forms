import { useState } from 'react'
import { ContractError } from '../api/http'
import type { RejectedRecord } from '../api/fighters'
import {
  DISCIPLINES,
  LEVELS,
  WEIGHT_CLASSES,
  getWeightClass,
  type WeightClassId,
} from '../domain/weightClasses'
import { ageOn } from '../lib/dates'
import { useDeleteFighter, useFighters } from '../queries/fighters'
import type { Fighter } from '../schemas/fighter'

type Props = {
  weightClass: WeightClassId | undefined
  onWeightClassChange: (value: WeightClassId | undefined) => void
}

export function FighterList({ weightClass, onWeightClassChange }: Props) {
  const query = useFighters({ weightClass })
  const remove = useDeleteFighter()

  return (
    <section className="panel" aria-labelledby="list-title">
      <div className="panel__header">
        <h2 id="list-title">Cartel de la velada</h2>
        <span className="fetching" aria-live="polite">
          {query.isFetching && !query.isPending ? 'Actualizando…' : ''}
        </span>
      </div>

      <div className="field field--inline">
        <label htmlFor="filter-class" className="field__label">
          Filtrar por categoría
        </label>
        <select
          id="filter-class"
          value={weightClass ?? ''}
          onChange={(e) => onWeightClassChange((e.target.value || undefined) as WeightClassId | undefined)}
        >
          <option value="">Todas</option>
          {WEIGHT_CLASSES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </div>

      {remove.isError && (
        <div className="banner banner--error" role="alert">
          No se pudo retirar la inscripción: {remove.error.message}
        </div>
      )}

      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <ListError error={query.error} onRetry={() => void query.refetch()} retrying={query.isFetching} />
      ) : (
        <>
          {query.data.rejected.length > 0 && <RejectedPanel rejected={query.data.rejected} />}
          {query.data.fighters.length === 0 ? (
            <p className="empty">
              {weightClass
                ? `Nadie inscrito todavía en peso ${getWeightClass(weightClass).label}. ¿Te animas?`
                : 'Todavía no hay nadie inscrito. Sé el primero en subir al ring.'}
            </p>
          ) : (
            <ul
              className={`fighters ${query.isPlaceholderData ? 'fighters--stale' : ''}`}
              aria-label={`${query.data.fighters.length} púgiles inscritos`}
            >
              {query.data.fighters.map((f) => (
                <FighterCard
                  key={f.id}
                  fighter={f}
                  removing={remove.isPending && remove.variables === f.id}
                  onRemove={() => remove.mutate(f.id)}
                />
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}

function FighterCard({
  fighter,
  removing,
  onRemove,
}: {
  fighter: Fighter
  removing: boolean
  onRemove: () => void
}) {
  const [confirming, setConfirming] = useState(false)
  const wc = getWeightClass(fighter.weightClass)
  const level = LEVELS.find((l) => l.id === fighter.level)!
  const discipline = DISCIPLINES.find((d) => d.id === fighter.discipline)!

  return (
    <li className={`fighter ${removing ? 'fighter--removing' : ''}`} aria-busy={removing}>
      <div className="fighter__main">
        <span className={`badge badge--${fighter.weightClass}`}>{wc.label}</span>
        <h3 className="fighter__name">
          {fighter.fullName}
          {fighter.ringName && <span className="fighter__nick"> «{fighter.ringName}»</span>}
        </h3>
        <p className="fighter__meta">
          {fighter.weightKg} kg · {ageOn(fighter.birthDate)} años · {level.label} (
          {fighter.fightsCount} {fighter.fightsCount === 1 ? 'combate' : 'combates'}) ·{' '}
          {discipline.label}
        </p>
      </div>
      <div className="fighter__actions">
        {removing ? (
          <span className="muted">Retirando…</span>
        ) : confirming ? (
          <>
            <span className="muted">¿Retirar?</span>
            <button
              type="button"
              className="button button--danger button--small"
              onClick={() => {
                setConfirming(false)
                onRemove()
              }}
            >
              Sí, retirar
            </button>
            <button type="button" className="button button--ghost button--small" onClick={() => setConfirming(false)}>
              No
            </button>
          </>
        ) : (
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => setConfirming(true)}
            aria-label={`Retirar a ${fighter.fullName}`}
          >
            Retirar
          </button>
        )}
      </div>
    </li>
  )
}

function ListSkeleton() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Cargando púgiles…</span>
      <ul className="fighters" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <li key={i} className="fighter fighter--skeleton">
            <div className="skeleton skeleton--badge" />
            <div className="skeleton skeleton--title" />
            <div className="skeleton skeleton--text" />
          </li>
        ))}
      </ul>
    </div>
  )
}

function ListError({
  error,
  onRetry,
  retrying,
}: {
  error: Error
  onRetry: () => void
  retrying: boolean
}) {
  const isContract = error instanceof ContractError
  return (
    <div className="banner banner--error" role="alert">
      <strong>
        {isContract ? 'El servidor ha respondido con un formato que no entendemos.' : 'No se ha podido cargar el cartel.'}
      </strong>{' '}
      {isContract
        ? 'Preferimos no mostrar datos de los que no nos fiamos.'
        : error.message}
      {isContract && (
        <details className="details">
          <summary>Detalles técnicos</summary>
          <ul>
            {error.issues.map((i, idx) => (
              <li key={idx}>
                <code>{i.path.join('.') || '(raíz)'}</code>: {i.message}
              </li>
            ))}
          </ul>
        </details>
      )}
      <div>
        <button type="button" className="button button--small" onClick={onRetry} disabled={retrying}>
          {retrying ? 'Reintentando…' : 'Reintentar'}
        </button>
      </div>
    </div>
  )
}

function RejectedPanel({ rejected }: { rejected: RejectedRecord[] }) {
  return (
    <div className="banner banner--warning" role="status">
      <strong>
        {rejected.length === 1
          ? 'Hemos descartado 1 registro del servidor que no cumple el contrato.'
          : `Hemos descartado ${rejected.length} registros del servidor que no cumplen el contrato.`}
      </strong>{' '}
      El resto del cartel se muestra con normalidad.
      <details className="details">
        <summary>Ver qué falla (validación Zod de la respuesta)</summary>
        {rejected.map((r) => (
          <div key={r.index} className="rejected">
            <p>
              Elemento #{r.index} · id <code>{JSON.stringify((r.raw as { id?: unknown })?.id ?? null)}</code>
            </p>
            <ul>
              {r.issues.map((i, idx) => (
                <li key={idx}>
                  <code>{i.path}</code>: {i.message}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </details>
    </div>
  )
}
