import type { FieldErrors } from 'react-hook-form'
import { fieldId } from '../lib/fieldId'

type Props = {
  errors: FieldErrors
  labels: Record<string, string>
  onSelect: (name: string) => void
}

function flatten(errors: FieldErrors, prefix = ''): { name: string; message: string }[] {
  return Object.entries(errors).flatMap(([key, value]) => {
    if (!value || typeof value !== 'object') return []
    const name = prefix ? `${prefix}.${key}` : key
    if ('message' in value && typeof value.message === 'string') {
      return [{ name, message: value.message }]
    }
    return flatten(value as FieldErrors, name)
  })
}

/** Resumen de errores tras enviar (patrón GOV.UK): enlaza a cada campo. */
export function ErrorSummary({ errors, labels, onSelect }: Props) {
  const items = flatten(errors)
  if (items.length === 0) return null

  return (
    <div className="error-summary" role="alert" aria-labelledby="error-summary-title">
      <h3 id="error-summary-title">
        {items.length === 1 ? 'Hay 1 campo por revisar' : `Hay ${items.length} campos por revisar`}
      </h3>
      <ul>
        {items.map((item) => (
          <li key={item.name}>
            <a
              href={`#${fieldId(item.name)}`}
              onClick={(e) => {
                e.preventDefault()
                onSelect(item.name)
              }}
            >
              <strong>{labels[item.name] ?? item.name}:</strong> {item.message}
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}
