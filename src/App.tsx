import { useState } from 'react'
import { ChaosPanel } from './components/ChaosPanel'
import { FighterForm } from './components/FighterForm'
import { FighterList } from './components/FighterList'
import { StatsBar } from './components/StatsBar'
import type { WeightClassId } from './domain/weightClasses'

export default function App() {
  const [weightClass, setWeightClass] = useState<WeightClassId | undefined>()

  return (
    <>
      <a className="skip-link" href="#form-title">
        Saltar al formulario
      </a>
      <header className="hero">
        <p className="hero__kicker">Velada amateur · Sábado 14 de febrero · Pabellón municipal</p>
        <h1>
          Full Contact <span>Night</span>
        </h1>
        <p className="hero__tagline">Valida o muere. Inscripciones abiertas hasta el pesaje oficial.</p>
        <StatsBar active={weightClass} onSelect={setWeightClass} />
      </header>
      <main className="layout">
        <FighterForm />
        <FighterList weightClass={weightClass} onWeightClassChange={setWeightClass} />
      </main>
      <footer className="footer">
        <ChaosPanel />
      </footer>
    </>
  )
}
