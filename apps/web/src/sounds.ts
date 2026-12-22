import type { GameView } from '@swap/engine';

/**
 * Each plays public/sounds/<name>.mp3, trimmed and levelled from free packs (WEB-7):
 * draw, flip, match: Juhani Junkala, "512 Sound Effects (8-bit style)" (CC0);
 * swap, swish: Kenney, Digital SFX; wrong: Kenney, Interface Sounds (CC0).
 */
const SOUNDS = ['draw', 'flip', 'swap', 'match', 'wrong', 'swish'] as const;
export type Sound = (typeof SOUNDS)[number];

const handCards = (v: GameView) => v.players.reduce((n, p) => n + p.cards.length, 0);
const peekKey = (v: GameView) => v.lastPeek && `${v.lastPeek.by}:${v.lastPeek.cardIds.join(' ')}`;

/**
 * The sound for what changed between two server views, read from the view alone (no rules).
 * A wrong match is not here: it arrives as a `mismatch` reveal.
 */
export function soundFor(prev: GameView | null, next: GameView | null): Sound | null {
  // A fresh deal changes every hand; that is not a swap.
  if (!prev || !next || ((next.phase === 'pull' || next.phase === 'peek') && prev.phase !== next.phase)) return null;
  const had = new Map(prev.players.map((p) => [p.id, new Set(p.cards.map((c) => c.id))]));
  const gained = next.players.some((p) => p.cards.some((c) => !had.get(p.id)?.has(c.id)));
  // Locking, not swishBy: a second swish-swish in the last round leaves swishBy unchanged.
  const locked = (v: GameView) => v.players.filter((p) => p.locked).length;
  if (locked(next) > locked(prev)) return 'swish';
  if (handCards(next) < handCards(prev)) return 'match';
  if (handCards(next) === handCards(prev) && gained) return 'swap';
  if (next.step.kind === 'drawn' && prev.step.kind !== 'drawn') return 'draw';
  if ((peekKey(next) && peekKey(next) !== peekKey(prev)) || (next.phase === 'ended' && prev.phase !== 'ended'))
    return 'flip';
  return null;
}

// Created on the first click or key press only: browsers block audio before a user gesture.
let ctx: AudioContext | undefined;
let buffers: Record<Sound, Promise<AudioBuffer | null>> | undefined;
export const unlockAudio = () => {
  const audio = (ctx ??= new AudioContext());
  // A file that fails to load stays silent: sound is a nicety, not worth an error.
  const load = (sound: Sound) =>
    fetch(`/sounds/${sound}.mp3`)
      .then((r) => r.arrayBuffer())
      .then((data) => audio.decodeAudioData(data))
      .catch(() => null);
  buffers ??= Object.fromEntries(SOUNDS.map((sound) => [sound, load(sound)])) as Record<Sound, Promise<AudioBuffer | null>>;
  // Mobile Safari can suspend the context again after backgrounding.
  if (ctx.state !== 'running') void ctx.resume();
};

const MUTE_KEY = 'swap:muted';
let muted: boolean | undefined;
// localStorage can be blocked (private mode); then the choice lasts for this page only.
export const isMuted = () => {
  try {
    muted ??= localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    muted = false;
  }
  return muted;
};
export const setMuted = (value: boolean) => {
  muted = value;
  try {
    localStorage.setItem(MUTE_KEY, value ? '1' : '0');
  } catch {}
};

export function play(sound: Sound | null) {
  const audio = ctx;
  if (!sound || !audio || !buffers || isMuted()) return;
  void buffers[sound].then((buffer) => {
    if (!buffer) return;
    const node = new AudioBufferSourceNode(audio, { buffer });
    node.connect(audio.destination);
    node.start();
  });
}
