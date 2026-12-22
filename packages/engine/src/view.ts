import type { Card, CardView } from './cards.ts';
import { roundDue, roundScore, swishPenaltyFor, type GameState, type Pull } from './game.ts';

export interface PlayerView {
  id: string;
  name: string;
  locked: boolean;
  hasPeeked: boolean;
  cards: CardView[];
  /** Id of the opponent this player owes a card after matching theirs. */
  owes?: string;
  /** Only once the round has ended; includes the penalty. */
  score?: number;
  /** The swish penalty within `score`; only once the round has ended, and only when charged. */
  penalty?: number;
}

export type StepView =
  | { kind: 'choose' | 'peekOwn' | 'spy' | 'blindSwap' }
  | { kind: 'drawn'; card: CardView }
  /** Set once picked; a card matched away since stays as its id alone, so "picked" never reads as "not picked". */
  | { kind: 'openSwap'; own?: CardView; other?: CardView };

/** Everything one player is allowed to know. Never contains a hidden card's face. */
export interface GameView {
  you: string;
  phase: GameState['phase'];
  hardMode: boolean;
  swishPenalty: boolean;
  ranks: GameState['ranks'];
  players: PlayerView[];
  /** Whose turn it is; null during the pull, the opening peek and while the reveal waits for owed cards. */
  turn: string | null;
  step: StepView;
  open: Card | null;
  stackCount: number;
  /** The engine accepts a draw: stack not empty, or a discard pile of 2+ to shuffle back in. */
  canDraw: boolean;
  /** Lets the client animate the drawn card out of the stack. */
  stackTopId: string | null;
  turnsTaken: number;
  swishBy: string | null;
  /** The starting pull, face up for everyone; the pull deck stays hidden. Null when the game was given a starter. */
  pull: Omit<Pull, 'deck'> | null;
  /** Ids only, shown to everyone; the peeker gets the face through a `reveal` or the step. */
  lastPeek: GameState['lastPeek'];
  log: string[];
}

const hide = (card: Card): CardView => ({ id: card.id });

export function viewFor(s: GameState, playerId: string): GameView {
  const ended = s.phase === 'ended';
  const active = s.phase === 'turn' && s.players[s.turn].id === playerId;
  const handCard = (id: string | undefined) =>
    s.players.flatMap((p) => p.hand).find((c) => c.id === id);
  const forActive = (card: Card | undefined) =>
    card && (active ? card : hide(card));
  const picked = (id: string | undefined) => (id ? (forActive(handCard(id)) ?? { id }) : undefined);

  return {
    you: playerId,
    phase: s.phase,
    hardMode: s.hardMode,
    swishPenalty: s.swishPenalty,
    ranks: s.ranks,
    players: s.players.map((p) => ({
      id: p.id,
      name: p.name,
      locked: p.locked,
      hasPeeked: p.hasPeeked,
      cards: p.hand.map((c) => (ended ? c : hide(c))),
      owes: p.owes?.to,
      score: ended ? roundScore(s, p) : undefined,
      penalty: (ended && swishPenaltyFor(s, p)) || undefined,
    })),
    turn: s.phase === 'turn' && !roundDue(s) ? s.players[s.turn].id : null,
    step:
      s.step.kind === 'drawn'
        ? { kind: 'drawn', card: forActive(s.step.card)! }
        : s.step.kind === 'openSwap'
          ? {
              kind: 'openSwap',
              own: picked(s.step.own),
              other: picked(s.step.other),
            }
          : { kind: s.step.kind },
    open: s.discard.at(-1) ?? null,
    stackCount: s.stack.length,
    canDraw: s.stack.length > 0 || s.discard.length > 1,
    stackTopId: s.stack.at(-1)?.id ?? null,
    turnsTaken: s.turnsTaken,
    swishBy: s.swishBy,
    pull: s.pull && { cards: s.pull.cards, tied: s.pull.tied },
    lastPeek: s.lastPeek,
    log: s.log,
  };
}
