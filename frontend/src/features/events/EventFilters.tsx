import type { FormEvent } from 'react'
import type { EventFilterValues } from './event.api'

type EventFiltersProps = {
  filters: EventFilterValues
  onChange: (nextFilters: EventFilterValues) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  onClear: () => void
}

const FILTER_FIELDS: Array<{ key: keyof EventFilterValues; label: string; type?: string }> = [
  { key: 'name', label: 'Search' },
  { key: 'venue', label: 'Venue' },
  { key: 'category', label: 'Category' },
  { key: 'startDate', label: 'Start date', type: 'date' },
  { key: 'endDate', label: 'End date', type: 'date' },
  { key: 'minPrice', label: 'Min price', type: 'number' },
  { key: 'maxPrice', label: 'Max price', type: 'number' },
]

export function EventFilters({ filters, onChange, onSubmit, onClear }: EventFiltersProps) {
  return (
    <form onSubmit={onSubmit} className="mt-5 grid gap-3 rounded-xl bg-white p-4 shadow-sm sm:grid-cols-3">
      {FILTER_FIELDS.map(({ key, label, type = 'text' }) => (
        <label key={key} className="text-sm">
          {label}
          <input
            type={type}
            value={filters[key]}
            onChange={(event) => onChange({ ...filters, [key]: event.target.value })}
            className="mt-1 w-full rounded-lg border p-2"
          />
        </label>
      ))}
      <div className="flex gap-2 sm:col-span-3">
        <button className="rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white">
          Apply filters
        </button>
        <button type="button" onClick={onClear} className="rounded-lg border px-3 py-2">
          Clear filters
        </button>
      </div>
    </form>
  )
}
