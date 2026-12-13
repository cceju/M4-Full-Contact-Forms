import { WEIGHT_CLASSES, type WeightClassId } from '../domain/weightClasses'
import { useFighterStats } from '../queries/fighters'

type Props = {
  active: WeightClassId | undefined
  onSelect: (value: WeightClassId | undefined) => void
}

/** Segunda query independiente (clave `['fighters','stats']`) que se invalida junto al listado. */
export function StatsBar({ active, onSelect }: Props) {
  const stats = useFighterStats()

  if (stats.isPending) {
    return (
      <p className="stats stats--loading" role="status">
        Contando púgiles…
      </p>
    )
  }
  if (stats.isError) {
    return (
      <p className="stats stats--error" role="alert">
        No se pudo cargar el recuento.{' '}
        <button type="button" className="link-button" onClick={() => void stats.refetch()}>
          Reintentar
        </button>
      </p>
    )
  }

  return (
    <nav className="stats" aria-label="Inscritos por categoría">
      <span className="stats__total">
        <strong>{stats.data.total}</strong> inscritos
      </span>
      <ul className="stats__chips">
        {WEIGHT_CLASSES.map((c) => {
          const selected = active === c.id
          return (
            <li key={c.id}>
              <button
                type="button"
                className={`chip ${selected ? 'chip--active' : ''}`}
                aria-pressed={selected}
                onClick={() => onSelect(selected ? undefined : c.id)}
              >
                {c.label} <span className="chip__count">{stats.data.byClass[c.id]}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
