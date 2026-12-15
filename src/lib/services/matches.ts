import 'server-only';
import { db } from '@/lib/db';
import { newId } from '@/lib/domain/ids';
import { addDays, nowIso, todayKey } from '@/lib/domain/datetime';
import { ServiceError } from './accounts';
import type { MatchLogRow, MatchReviewRow } from '@/types/db';
import type { z } from 'zod';
import type { matchReviewSchema, matchSchema } from '@/lib/validation/schemas';

type MatchInput = z.infer<typeof matchSchema>;
type ReviewInput = z.infer<typeof matchReviewSchema>;

export interface MatchDetail {
  match: MatchLogRow;
  reviews: MatchReviewRow[];
}

/** Guarda un partido. Lo que no se sepa llega como `undefined` y se guarda nulo. */
export async function saveMatch(athleteId: string, input: MatchInput): Promise<MatchLogRow> {
  const payload = {
    date: input.date,
    opponent: input.opponent,
    category: input.category ?? null,
    competition: input.competition ?? null,
    home: input.home ?? null,
    minutes: input.minutes ?? null,
    goals: input.goals ?? null,
    shots_on_goal: input.shotsOnGoal ?? null,
    shot_attempts: input.shotAttempts ?? null,
    clean_steals: input.cleanSteals ?? null,
    failed_steals: input.failedSteals ?? null,
    fouls: input.fouls ?? null,
    cards: input.cards ?? null,
    rpe: input.rpe ?? null,
    pain_before: input.painBefore ?? null,
    pain_during: input.painDuring ?? null,
    pain_after: input.painAfter ?? null,
    note: input.note ?? null,
    updated_at: nowIso(),
  };

  if (input.matchId) {
    const existing = await ownMatch(athleteId, input.matchId);
    const updated = await db().update('match_logs', existing.id, payload);
    return updated ?? { ...existing, ...payload };
  }

  const row: MatchLogRow = { id: newId(), athlete_id: athleteId, ...payload, created_at: nowIso() };
  await db().insert('match_logs', row);
  return row;
}

export async function listMatches(athleteId: string, days = 365, today = todayKey()): Promise<MatchLogRow[]> {
  const rows = await db().select('match_logs', { athlete_id: athleteId, date: { gte: addDays(today, -days) } });
  return rows.sort((a, b) => b.date.localeCompare(a.date));
}

export async function matchDetail(athleteId: string, matchId: string): Promise<MatchDetail | null> {
  const [match] = await db().select('match_logs', { id: matchId, athlete_id: athleteId });
  if (!match) return null;
  const reviews = await db().select('match_reviews', { match_id: match.id });
  return { match, reviews: reviews.sort((a, b) => a.created_at.localeCompare(b.created_at)) };
}

/** Una revisión por situación: reenviar la misma situación la actualiza. */
export async function saveReview(athleteId: string, input: ReviewInput): Promise<MatchReviewRow> {
  const match = await ownMatch(athleteId, input.matchId);
  const [existing] = await db().select('match_reviews', { match_id: match.id, situation: input.situation });
  if (existing) {
    const updated = await db().update('match_reviews', existing.id, { answer: input.answer, phase: input.phase });
    return updated ?? existing;
  }
  const row: MatchReviewRow = {
    id: newId(),
    match_id: match.id,
    athlete_id: athleteId,
    phase: input.phase,
    situation: input.situation,
    answer: input.answer,
    created_at: nowIso(),
  };
  await db().insert('match_reviews', row);
  return row;
}

export async function deleteMatch(athleteId: string, matchId: string): Promise<void> {
  const match = await ownMatch(athleteId, matchId);
  const reviews = await db().select('match_reviews', { match_id: match.id });
  await Promise.all(reviews.map((review) => db().remove('match_reviews', review.id)));
  await db().remove('match_logs', match.id);
}

/** Propietario: un partido sólo lo toca quien lo jugó. */
async function ownMatch(athleteId: string, matchId: string): Promise<MatchLogRow> {
  const [match] = await db().select('match_logs', { id: matchId, athlete_id: athleteId });
  if (!match) throw new ServiceError('Ese partido no es tuyo.');
  return match;
}
