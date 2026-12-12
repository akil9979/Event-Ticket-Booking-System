import conferenceImage from '../../assets/categories/conference.jpg'
import culturalImage from '../../assets/categories/cultural.jpg'
import musicImage from '../../assets/categories/music.jpg'
import sportsImage from '../../assets/categories/sports.jpg'
import theatreImage from '../../assets/categories/theatre.jpg'
import workshopImage from '../../assets/categories/workshop.jpg'
import fallbackImage from '../../assets/event-collage.png'

export type CategoryImageInfo = {
  src: string
  alt: string
}

export const CATEGORY_EXPLORE_ITEMS = [
  {
    category: 'Music',
    label: 'Music & Concerts',
    src: musicImage,
    alt: 'Illustrative live music concert lighting and crowd',
  },
  {
    category: 'Sports',
    label: 'Sports & Matches',
    src: sportsImage,
    alt: 'Illustrative floodlit stadium and sports stands',
  },
  {
    category: 'Conference',
    label: 'Tech & Conferences',
    src: conferenceImage,
    alt: 'Illustrative conference auditorium and keynote stage',
  },
  {
    category: 'Theatre',
    label: 'Theatre & Comedy',
    src: theatreImage,
    alt: 'Illustrative theatre stage with warm spotlights',
  },
  {
    category: 'Workshop',
    label: 'Workshops',
    src: workshopImage,
    alt: 'Illustrative collaborative creative workshop session',
  },
  {
    category: 'Cultural',
    label: 'Cultural Festivals',
    src: culturalImage,
    alt: 'Illustrative traditional cultural festival performance',
  },
]

const CATEGORY_VARIANTS: Array<{ keywords: string[]; image: CategoryImageInfo }> = [
  {
    keywords: ['music', 'concert', 'live', 'gig', 'band', 'jazz', 'rock'],
    image: { src: musicImage, alt: 'Illustrative live music concert lighting and crowd' },
  },
  {
    keywords: ['sport', 'cricket', 'football', 'match', 'stadium', 'tournament'],
    image: { src: sportsImage, alt: 'Illustrative floodlit stadium and sports stands' },
  },
  {
    keywords: ['conference', 'tech', 'keynote', 'summit', 'networking', 'meetup', 'startup'],
    image: { src: conferenceImage, alt: 'Illustrative conference auditorium and keynote stage' },
  },
  {
    keywords: ['theatre', 'theater', 'drama', 'comedy', 'standup', 'stage', 'play'],
    image: { src: theatreImage, alt: 'Illustrative theatre stage with warm spotlights' },
  },
  {
    keywords: ['workshop', 'training', 'seminar', 'bootcamp', 'class'],
    image: { src: workshopImage, alt: 'Illustrative collaborative creative workshop session' },
  },
  {
    keywords: ['cultural', 'culture', 'festival', 'dance', 'art', 'heritage'],
    image: { src: culturalImage, alt: 'Illustrative traditional cultural festival performance' },
  },
]

export function getCategoryImage(category: string): CategoryImageInfo {
  const normalized = category.trim().toLowerCase()

  for (const entry of CATEGORY_VARIANTS) {
    if (entry.keywords.some((keyword) => normalized.includes(keyword))) {
      return entry.image
    }
  }

  return {
    src: fallbackImage,
    alt: 'Illustrative live events and entertainment collage',
  }
}
