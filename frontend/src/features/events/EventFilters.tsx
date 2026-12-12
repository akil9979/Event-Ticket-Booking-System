import type { FormEvent } from 'react'
import type { EventFilterValues } from './event.api'

type EventFiltersProps = {
  filters: EventFilterValues
  onChange: (nextFilters: EventFilterValues) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  onClear: () => void
  error?: string
  compact?: boolean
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

export function EventFilters({
  filters,
  onChange,
  onSubmit,
  onClear,
  error,
  compact = false,
}: EventFiltersProps) {
  return (
    <form
      onSubmit={onSubmit}
      className={
        compact
          ? 'grid gap-3 sm:grid-cols-2'
          : 'mt-5 grid gap-3 rounded-xl bg-white p-4 shadow-sm sm:grid-cols-3'
      }
    >
      {FILTER_FIELDS.map(({ key, label, type = 'text' }) => (
        <label key={key} className="text-sm font-medium text-slate-700">
          {label}
          <input
            type={type}
            value={filters[key]}
            onChange={(event) => onChange({ ...filters, [key]: event.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-300 p-2 font-normal text-slate-900"
          />
        </label>
      ))}

      {error && (
        <p role="alert" className="text-sm text-rose-600 sm:col-span-2">
          {error}
        </p>
      )}

      <div className={`flex flex-wrap gap-2 pt-2 ${compact ? 'sm:col-span-2 sm:justify-end' : 'sm:col-span-3'}`}>
        <button
          type="button"
          onClick={onClear}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Clear filters
        </button>
        <button
          type="submit"
          className="rounded-lg bg-violet-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-violet-800"
        >
          Apply filters
        </button>
      </div>
    </form>
  )
}
