import { useState, type FormEvent } from 'react'
import { Search, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

const EVENT_CATEGORIES = [
  'Music',
  'Technology',
  'Conference',
  'Sports',
  'Theatre',
  'Comedy',
  'Workshop',
  'Cultural',
]

export type HeaderSearchHandlers = {
  query: string
  category: string
  onQueryChange: (query: string) => void
  onApply: (query: string, category: string) => void
  onClear: () => void
}

type HeaderSearchBarProps = {
  searchHandlers?: HeaderSearchHandlers
}

export function HeaderSearchBar({ searchHandlers }: HeaderSearchBarProps) {
  const navigate = useNavigate()
  const [localQuery, setLocalQuery] = useState('')
  const [localCategory, setLocalCategory] = useState('')

  const query = searchHandlers ? searchHandlers.query : localQuery
  const category = searchHandlers ? searchHandlers.category : localCategory

  function navigateToEventsSearch(nextQuery: string, nextCategory: string) {
    const params = new URLSearchParams()
    const trimmedQuery = nextQuery.trim()
    if (trimmedQuery) params.set('name', trimmedQuery)
    if (nextCategory) params.set('category', nextCategory)

    const search = params.toString()
    navigate(`/events${search ? `?${search}` : ''}`)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (searchHandlers) {
      searchHandlers.onApply(query.trim(), category)
    } else {
      navigateToEventsSearch(query, category)
    }
  }

  function handleQueryChange(nextQuery: string) {
    if (searchHandlers) {
      searchHandlers.onQueryChange(nextQuery)
    } else {
      setLocalQuery(nextQuery)
    }
  }

  function handleCategoryChange(nextCategory: string) {
    if (searchHandlers) {
      searchHandlers.onApply(query.trim(), nextCategory)
    } else {
      setLocalCategory(nextCategory)
    }
  }

  function handleClear() {
    if (searchHandlers) {
      searchHandlers.onClear()
    } else {
      setLocalQuery('')
      setLocalCategory('')
    }
  }

  const hasValue = query.length > 0 || category.length > 0

  return (
    <form
      role="search"
      aria-label="Search events"
      onSubmit={handleSubmit}
      className="flex min-w-0 flex-1 items-stretch overflow-hidden rounded-full border border-slate-200 bg-white shadow-2xs transition hover:border-violet-300 focus-within:border-violet-600 focus-within:ring-2 focus-within:ring-violet-100"
    >
      <div className="flex shrink-0 items-center border-r border-slate-200 bg-violet-50/90 px-3 py-2">
        <select
          aria-label="Search category"
          value={category}
          onChange={(event) => handleCategoryChange(event.target.value)}
          className="max-w-28 cursor-pointer truncate bg-transparent text-xs font-semibold text-violet-800 focus:outline-none sm:max-w-40 sm:text-sm"
        >
          <option value="">All Categories</option>
          {EVENT_CATEGORIES.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </div>

      <div className="flex min-w-0 flex-1 items-center px-3 py-2">
        <button
          type="submit"
          aria-label="Submit search"
          className="mr-2 shrink-0 rounded-full p-0.5 text-violet-600 transition hover:bg-violet-50 hover:text-violet-700"
        >
          <Search className="h-4 w-4" aria-hidden="true" />
        </button>

        <input
          type="text"
          value={query}
          onChange={(event) => handleQueryChange(event.target.value)}
          placeholder="Search for events, venues, and more..."
          aria-label="Search for events and venues"
          className="min-w-0 flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
        />

        {hasValue && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear search"
            className="ml-1 shrink-0 rounded-full p-0.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </form>
  )
}
