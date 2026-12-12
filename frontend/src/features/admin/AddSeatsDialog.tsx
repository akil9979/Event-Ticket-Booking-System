import { useState } from 'react'
import type { EventItem } from '../events/event.api'

type AddSeatsDialogProps = {
  event: EventItem
  onClose: () => void
  onSave: (seats: number) => Promise<void>
}

export function AddSeatsDialog({ event, onClose, onSave }: AddSeatsDialogProps) {
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const seats = Number(value)

  async function submit() {
    if (!Number.isInteger(seats) || seats < 1) {
      setError('Enter a positive whole number of seats.')
      return
    }

    setSaving(true)
    try {
      await onSave(seats)
    } catch (err) {
      setError((err as Error).message)
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="seats-title"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
      >
        <h2 id="seats-title" className="text-xl font-bold">
          Add seats
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          {event.name} has {event.availableSeats} available seats.
        </p>

        <label className="mt-4 block text-sm font-medium">
          Additional seats
          <input
            aria-label="Additional seats"
            type="number"
            value={value}
            onChange={(changeEvent) => {
              setValue(changeEvent.target.value)
              setError('')
            }}
            className="mt-1 w-full rounded-lg border p-2"
          />
        </label>

        {value && Number.isInteger(seats) && seats > 0 && (
          <p className="mt-2 text-sm text-slate-600">
            Expected available seats: {event.availableSeats + seats}
          </p>
        )}

        {error && (
          <p role="alert" className="mt-3 text-sm text-rose-700">
            {error}
          </p>
        )}

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-xl border px-4 py-2"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={saving}
            className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white"
          >
            {saving ? 'Adding…' : 'Add Seats'}
          </button>
        </div>
      </div>
    </div>
  )
}
