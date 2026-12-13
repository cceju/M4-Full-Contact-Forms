/** Fecha `YYYY-MM-DD` → Date a medianoche local (evita desfases de zona horaria). */
export function parseIsoDate(value: string): Date {
  const [y, m, d] = value.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function startOfToday(now: Date = new Date()): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate())
}

/** Edad cumplida en años a fecha de `now`. */
export function ageOn(birthDate: string, now: Date = new Date()): number {
  const birth = parseIsoDate(birthDate)
  let age = now.getFullYear() - birth.getFullYear()
  const hadBirthday =
    now.getMonth() > birth.getMonth() ||
    (now.getMonth() === birth.getMonth() && now.getDate() >= birth.getDate())
  if (!hadBirthday) age -= 1
  return age
}

/** Días completos transcurridos desde `date` hasta hoy (negativo si es futura). */
export function daysSince(date: string, now: Date = new Date()): number {
  const ms = startOfToday(now).getTime() - parseIsoDate(date).getTime()
  return Math.round(ms / 86_400_000)
}

/** Fecha de hoy desplazada `days` días, en formato `YYYY-MM-DD`. */
export function isoDateFromToday(days: number, now: Date = new Date()): string {
  const d = startOfToday(now)
  d.setDate(d.getDate() + days)
  return toIsoDate(d)
}

export function toIsoDate(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mm}-${dd}`
}
