import { useState } from 'react'
import type { EventItem } from '../events/event.api'

type DeleteEventDialogProps = {
  event: EventItem
  onClose: () => void
  onDelete: () => Promise<void>
}

export function DeleteEventDialog({ event, onClose, onDelete }: DeleteEventDialogProps) {
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState(false)

  async function remove() {
    setDeleting(true)
    try {
      await onDelete()
    } catch (err) {
      setError((err as Error).message)
      setDeleting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-title"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
      >
        <h2 id="delete-title" className="text-xl font-bold">
          Delete event?
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Delete <strong>{event.name}</strong>? This removes the event from future discovery.
        </p>

        {error && (
          <p role="alert" className="mt-3 text-sm text-rose-700">
            {error}
          </p>
        )}

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="rounded-xl border px-4 py-2"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void remove()}
            disabled={deleting}
            className="rounded-xl bg-rose-600 px-4 py-2 font-semibold text-white"
          >
            {deleting ? 'Deleting…' : 'Delete Event'}
          </button>
        </div>
      </div>
    </div>
  )
}
