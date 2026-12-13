import type { Fighter } from '../schemas/fighter'
import { isoDateFromToday } from '../lib/dates'

/**
 * "Base de datos" del servidor simulado. Se guarda en localStorage para que
 * las inscripciones sobrevivan a una recarga. Se tipa como `unknown[]` a
 * propósito: el servidor no garantiza nada, el cliente valida.
 */
const STORAGE_KEY = 'velada-fc:fighters'

function birth(yearsAgo: number): string {
  return isoDateFromToday(-Math.round(yearsAgo * 365.25))
}

export function seedFighters(): Fighter[] {
  return [
    {
      id: '0b7f5c1e-3a52-4d8e-9a77-1f0c2d4e6a01',
      createdAt: '2026-11-20T10:15:00.000Z',
      fullName: 'Lucía Ramos Vidal',
      ringName: 'La Tormenta',
      email: 'lucia.ramos@example.com',
      phone: '612 345 678',
      birthDate: birth(24),
      guardianConsent: false,
      weightKg: 59.4,
      weightClass: 'pluma',
      level: 'amateur',
      fightsCount: 3,
      discipline: 'low-kick',
      medicalCertDate: isoDateFromToday(-40),
      emergencyContact: { name: 'Marta Vidal', phone: '699 111 222' },
    },
    {
      id: '6c2a9e4b-81d3-4f0a-b5c6-2e7d8f9a0b02',
      createdAt: '2026-11-22T17:40:00.000Z',
      fullName: 'Iker Goikoetxea Sanz',
      ringName: '',
      email: 'iker.g@example.com',
      phone: '655 210 987',
      birthDate: birth(19),
      guardianConsent: false,
      weightKg: 72.8,
      weightClass: 'welter',
      level: 'debutante',
      fightsCount: 0,
      discipline: 'full-contact',
      medicalCertDate: isoDateFromToday(-12),
      emergencyContact: { name: 'Ana Sanz', phone: '688 765 432' },
    },
    {
      id: 'a41e7d2c-5b9f-4e3a-8c1d-3f2e1d0c9b03',
      createdAt: '2026-11-25T09:05:00.000Z',
      fullName: 'Samuel Okafor Díaz',
      ringName: 'Martillo',
      email: 'samuel.okafor@example.com',
      phone: '611 908 776',
      birthDate: birth(29),
      guardianConsent: false,
      weightKg: 91.2,
      weightClass: 'pesado',
      level: 'semipro',
      fightsCount: 14,
      discipline: 'k1',
      medicalCertDate: isoDateFromToday(-90),
      emergencyContact: { name: 'Grace Okafor', phone: '644 300 200' },
    },
    {
      id: 'f9d8c7b6-a5e4-4d3c-9b2a-1e0f9d8c7b04',
      createdAt: '2026-12-01T19:30:00.000Z',
      fullName: 'Nerea Castillo Ruiz',
      ringName: 'Nena',
      email: 'nerea.castillo@example.com',
      phone: '622 444 555',
      birthDate: birth(17),
      guardianConsent: true,
      weightKg: 52.1,
      weightClass: 'mosca',
      level: 'amateur',
      fightsCount: 2,
      discipline: 'full-contact',
      medicalCertDate: isoDateFromToday(-5),
      emergencyContact: { name: 'Pilar Ruiz', phone: '677 888 999' },
    },
  ]
}

/** Registro deliberadamente corrupto para demostrar la validación de la respuesta. */
export const CORRUPT_RECORD = {
  id: 'fighter-42',
  createdAt: 'ayer por la tarde',
  fullName: 'Registro Migrado Mal',
  ringName: '',
  email: 'sin-arroba.example.com',
  phone: '612 000 111',
  birthDate: '1998-02-30',
  guardianConsent: 'no',
  weightKg: '72,5 kg',
  weightClass: 'superpesado',
  level: 'amateur',
  fightsCount: 4,
  discipline: 'full-contact',
  medicalCertDate: '2026-10-01',
  emergencyContact: null,
} as const

function load(): unknown[] {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY)
    if (raw) {
      const parsed: unknown = JSON.parse(raw)
      if (Array.isArray(parsed)) return parsed
    }
  } catch {
    // localStorage no disponible o JSON roto: se vuelve a la semilla.
  }
  return seedFighters()
}

let rows: unknown[] = load()

function persist() {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(rows))
  } catch {
    // Sin persistencia: no es crítico para el mock.
  }
}

export const db = {
  all: (): unknown[] => [...rows],
  insert(row: Fighter) {
    rows = [row, ...rows]
    persist()
  },
  remove(id: string): boolean {
    const before = rows.length
    rows = rows.filter((r) => (r as { id?: unknown }).id !== id)
    persist()
    return rows.length < before
  },
  reset(data: unknown[] = seedFighters()) {
    rows = [...data]
    persist()
  },
}
