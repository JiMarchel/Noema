import {
  Rating,
  State,
  createEmptyCard,
  fsrs,
} from 'ts-fsrs'
import type { Card, Grade } from 'ts-fsrs'
import type { StoredFsrsCard } from '#/db/schema'
import type { FsrsState, ReviewRating } from '#/lib/api/schemas'

const scheduler = fsrs()

const RATING_MAP: Record<ReviewRating, Grade> = {
  again: Rating.Again,
  hard: Rating.Hard,
  good: Rating.Good,
  easy: Rating.Easy,
}

function stateNumberToLabel(state: number): FsrsState['state'] {
  switch (state) {
    case State.Learning:
      return 'learning'
    case State.Review:
      return 'review'
    case State.Relearning:
      return 'relearning'
    default:
      return 'new'
  }
}

export function serializeFsrsCard(card: Card): StoredFsrsCard {
  return {
    due: card.due.toISOString(),
    stability: card.stability,
    difficulty: card.difficulty,
    scheduled_days: card.scheduled_days,
    reps: card.reps,
    lapses: card.lapses,
    learning_steps: card.learning_steps,
    state: card.state,
    last_review: card.last_review ? card.last_review.toISOString() : undefined,
  }
}

export function deserializeFsrsCard(stored: StoredFsrsCard): Card {
  return {
    due: new Date(stored.due),
    stability: stored.stability,
    difficulty: stored.difficulty,
    scheduled_days: stored.scheduled_days,
    reps: stored.reps,
    lapses: stored.lapses,
    learning_steps: stored.learning_steps,
    state: stored.state as State,
    last_review: stored.last_review ? new Date(stored.last_review) : undefined,
  }
}

export function toApiFsrsState(stored: StoredFsrsCard): FsrsState {
  return {
    stability: Number(stored.stability.toFixed(2)),
    difficulty: Number(stored.difficulty.toFixed(2)),
    reps: stored.reps,
    lapses: stored.lapses,
    state: stateNumberToLabel(stored.state),
    last_review_at: stored.last_review ?? null,
    due_at: stored.due,
  }
}

export function createInitialFsrsCard(now = new Date()): StoredFsrsCard {
  return serializeFsrsCard(createEmptyCard(now))
}

export function gradeFsrsCard(
  stored: StoredFsrsCard,
  rating: ReviewRating,
  now = new Date(),
): {
  nextCard: StoredFsrsCard
  nextDueAt: Date
  apiState: FsrsState
} {
  const card = deserializeFsrsCard(stored)
  const record = scheduler.next(card, now, RATING_MAP[rating])
  const nextCard = serializeFsrsCard(record.card)
  return {
    nextCard,
    nextDueAt: record.card.due,
    apiState: toApiFsrsState(nextCard),
  }
}
