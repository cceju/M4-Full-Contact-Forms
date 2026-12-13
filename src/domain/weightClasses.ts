/**
 * Categorías de peso de la velada.
 *
 * Tabla simplificada creada para esta práctica (no es la tabla oficial de
 * ninguna federación). El rango es (min, max]: se excluye el mínimo y se
 * incluye el máximo, igual que en un pesaje real ("hasta 60 kg").
 */
export const WEIGHT_CLASSES = [
  { id: 'mosca', label: 'Mosca', min: 45, max: 54 },
  { id: 'pluma', label: 'Pluma', min: 54, max: 60 },
  { id: 'ligero', label: 'Ligero', min: 60, max: 67 },
  { id: 'welter', label: 'Wélter', min: 67, max: 75 },
  { id: 'medio', label: 'Medio', min: 75, max: 86 },
  { id: 'pesado', label: 'Pesado', min: 86, max: 130 },
] as const

export type WeightClass = (typeof WEIGHT_CLASSES)[number]
export type WeightClassId = WeightClass['id']

export const WEIGHT_CLASS_IDS = WEIGHT_CLASSES.map((c) => c.id) as [
  WeightClassId,
  ...WeightClassId[],
]

export const MIN_WEIGHT_KG = WEIGHT_CLASSES[0].min
export const MAX_WEIGHT_KG = WEIGHT_CLASSES[WEIGHT_CLASSES.length - 1].max

export function getWeightClass(id: WeightClassId): WeightClass {
  // El tipo garantiza que existe; el `!` solo calma al compilador.
  return WEIGHT_CLASSES.find((c) => c.id === id)!
}

/** Devuelve la categoría en la que entra un peso, o `undefined` si ninguna. */
export function suggestWeightClass(weightKg: number): WeightClass | undefined {
  if (!Number.isFinite(weightKg)) return undefined
  return WEIGHT_CLASSES.find((c) => weightKg > c.min && weightKg <= c.max)
}

export function isWeightInClass(weightKg: number, id: WeightClassId): boolean {
  const c = getWeightClass(id)
  return weightKg > c.min && weightKg <= c.max
}

export function formatRange(c: WeightClass): string {
  return `${c.min}–${c.max} kg`
}

export const LEVELS = [
  { id: 'debutante', label: 'Debutante', hint: 'Sin combates oficiales' },
  { id: 'amateur', label: 'Amateur', hint: 'Al menos 1 combate' },
  { id: 'semipro', label: 'Semiprofesional', hint: '5 combates o más' },
] as const
export type LevelId = (typeof LEVELS)[number]['id']
export const LEVEL_IDS = LEVELS.map((l) => l.id) as [LevelId, ...LevelId[]]

export const DISCIPLINES = [
  { id: 'full-contact', label: 'Full contact', hint: 'Golpes por encima de la cintura' },
  { id: 'low-kick', label: 'Low kick', hint: 'Se permiten patadas a la pierna' },
  { id: 'k1', label: 'K-1', hint: 'Low kick + rodillas' },
] as const
export type DisciplineId = (typeof DISCIPLINES)[number]['id']
export const DISCIPLINE_IDS = DISCIPLINES.map((d) => d.id) as [
  DisciplineId,
  ...DisciplineId[],
]
