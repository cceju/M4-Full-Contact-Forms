import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from './App'
import { isoDateFromToday, toIsoDate } from './lib/dates'
import { chaos } from './mocks/chaos'
import { seedFighters } from './mocks/db'
import { renderWithClient } from './test/renderWithClient'

function yearsAgo(years: number): string {
  const d = new Date()
  d.setFullYear(d.getFullYear() - years)
  return toIsoDate(d)
}

async function fillValidForm(user: ReturnType<typeof userEvent.setup>, email = 'dani@example.com') {
  await user.type(screen.getByLabelText(/nombre y apellidos/i), 'Dani Ferrer Gil')
  await user.type(screen.getByLabelText(/^email/i), email)
  const personal = screen.getByRole('group', { name: /datos personales/i })
  await user.type(within(personal).getByLabelText(/^teléfono/i), '633 222 111')
  fireEvent.change(screen.getByLabelText(/fecha de nacimiento/i), {
    target: { value: yearsAgo(22) },
  })
  await user.type(screen.getByLabelText(/^peso/i), '70.5')
  await user.selectOptions(screen.getByLabelText(/categoría de peso/i), 'welter')
  await user.click(screen.getByRole('radio', { name: /debutante/i }))
  await user.type(screen.getByLabelText(/combates previos/i), '0')
  await user.selectOptions(screen.getByLabelText(/modalidad/i), 'k1')
  fireEvent.change(screen.getByLabelText(/certificado médico/i), {
    target: { value: isoDateFromToday(-10) },
  })
  const emergency = screen.getByRole('group', { name: /contacto de emergencia/i })
  await user.type(within(emergency).getByLabelText(/nombre/i), 'Rosa Gil')
  await user.type(within(emergency).getByLabelText(/teléfono/i), '644 555 666')
  await user.click(screen.getByLabelText(/acepto el reglamento/i))
}

describe('App', () => {
  it('muestra el estado de carga y después el cartel', async () => {
    renderWithClient(<App />)
    expect(screen.getByText(/cargando púgiles/i)).toBeInTheDocument()
    expect(await screen.findByText('Lucía Ramos Vidal')).toBeInTheDocument()
  })

  it('al enviar vacío marca los campos como inválidos de forma accesible', async () => {
    const user = userEvent.setup()
    renderWithClient(<App />)

    await user.click(screen.getByRole('button', { name: /inscribirme/i }))

    const summary = await screen.findByRole('alert', { name: /campos por revisar/i })
    expect(summary).toBeInTheDocument()

    const name = screen.getByLabelText(/nombre y apellidos/i)
    expect(name).toHaveAttribute('aria-invalid', 'true')
    expect(name).toHaveAccessibleDescription(/dinos cómo te llamas/i)
    expect(name).toHaveFocus() // RHF lleva el foco al primer campo con error

    expect(screen.getByLabelText(/^peso/i)).toHaveAccessibleDescription(/indica tu peso/i)
  })

  it('inscribe a un púgil, invalida las queries y lo muestra en el listado', async () => {
    const user = userEvent.setup()
    renderWithClient(<App />)
    await screen.findByText('Lucía Ramos Vidal')
    expect(screen.getByText(/inscritos/).textContent).toContain(String(seedFighters().length))

    await fillValidForm(user)
    await user.click(screen.getByRole('button', { name: /inscribirme/i }))

    expect(await screen.findByText(/dentro del cartel/i)).toBeInTheDocument()
    // La invalidación refresca listado y estadísticas.
    expect(await screen.findByText('Dani Ferrer Gil')).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.getByText(/inscritos/).textContent).toContain(String(seedFighters().length + 1)),
    )
    // El formulario se vacía tras el éxito.
    expect(screen.getByLabelText(/nombre y apellidos/i)).toHaveValue('')
    expect(screen.getByLabelText(/categoría de peso/i)).toHaveValue('')
    expect(screen.getByLabelText(/^peso/i)).toHaveValue(null)
    expect(screen.getByRole('radio', { name: /debutante/i })).not.toBeChecked()
  })

  it('pinta en su campo el error 409 que devuelve el servidor', async () => {
    const user = userEvent.setup()
    renderWithClient(<App />)
    await fillValidForm(user, seedFighters()[0].email)
    await user.click(screen.getByRole('button', { name: /inscribirme/i }))

    const email = screen.getByLabelText(/^email/i)
    await waitFor(() => expect(email).toHaveAccessibleDescription(/ya hay un púgil inscrito/i))
    expect(email).toHaveAttribute('aria-invalid', 'true')
  })

  it('comunica un error 500 del servidor sin perder lo escrito', async () => {
    chaos.set({ failNextCreate: true })
    const user = userEvent.setup()
    renderWithClient(<App />)
    await fillValidForm(user)
    await user.click(screen.getByRole('button', { name: /inscribirme/i }))

    expect(await screen.findByText(/no responde/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/nombre y apellidos/i)).toHaveValue('Dani Ferrer Gil')
  })

  it('descarta el registro corrupto del API y lo explica (bonus)', async () => {
    chaos.set({ corruptRecord: true })
    renderWithClient(<App />)

    expect(await screen.findByText(/descartado 1 registro/i)).toBeInTheDocument()
    expect(screen.queryByText('Registro Migrado Mal')).not.toBeInTheDocument()
    expect(screen.getByText('Lucía Ramos Vidal')).toBeInTheDocument()
  })

  it('muestra error y permite reintentar si el formato del listado es inválido', async () => {
    chaos.set({ brokenEnvelope: true })
    const user = userEvent.setup()
    renderWithClient(<App />)

    expect(await screen.findByText(/formato que no entendemos/i)).toBeInTheDocument()

    chaos.set({ brokenEnvelope: false })
    await user.click(screen.getByRole('button', { name: /reintentar/i }))
    expect(await screen.findByText('Lucía Ramos Vidal')).toBeInTheDocument()
  })
})
