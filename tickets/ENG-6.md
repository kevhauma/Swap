# ENG-6 · Match an opponent's card first, give a card after

**Priority:** P1 · **Area:** Engine · **Type:** Feature

## User story

As a player matching an opponent's card, I want my match to count on the first tap, so a player
matching their own card (one tap) does not beat me just because I also have to pick a card to
give.

## Description

Playtest feedback (2026-12-22): matching an opponent's card needs two taps before anything
reaches the server, so the "first message wins" race (rule 2) is unfair. The match is sent on
the first tap; after a correct match the matcher owes that opponent a card and picks it next.

## Current situation (as-is)

- [Board.tsx:119](../apps/web/src/Board.tsx#L119): tapping an opponent's card in match mode only
  sets `matchGive` locally; the `match` action (with `give`) is sent after the second tap.
- [game.ts:328](../packages/engine/src/game.ts#L328): `match` takes `give` in the same action,
  so the race is decided only after both choices.

## Desired result (to-be)

- Tapping an opponent's card in match mode sends `match` straight away.
- Correct match: the card goes to the discard pile and the matcher **owes** that opponent a card
  (a per-player pending give). The matcher then taps one of their own cards to give it; it goes
  into the matched card's slot.
- While owing: only the matcher is blocked (no turn actions, no matching). Everyone else plays
  on. If it is the matcher's turn, the turn waits.
- The round cannot end (reveal) while any give is owed; it ends right after the last give.
- A matcher who is away: their bot gives a card at once.
- Wrong match: unchanged (penalty card, nothing owed).
- Matcher with no cards left: nothing owed (as today).

## Acceptance criteria

- [ ] `match` no longer carries `give`; a new `give` action resolves the debt. Typed in the
      engine `Action`, validated by the server.
- [ ] The view shows the matcher (and everyone) who owes whom; the client prompts the matcher.
- [ ] Owing blocks the matcher's actions and matches with a clear error; others are unaffected.
- [ ] Round end waits for every owed give.
- [ ] Bots resolve an owed give (`bot.ts`), so away seats never stall it.
- [ ] Owed opponent becomes locked (swish) before the give: decide in code and test (see Notes).
- [ ] `GAME_OVERVIEW.md` section 5 gets a row for the give order and round-end wait.
- [ ] Engine tests cover: first message wins with a one-tap opponent match, give fills the
      slot, matcher blocked while owing, others not blocked, round end waits, wrong match owes
      nothing, matcher with an empty hand owes nothing, view leaks no hidden face.
- [ ] `npm run check` passes.
- [ ] Verified live in the browser: two tabs, match an opponent card, give, both hands update.

## Notes

- Open edge for the implementer: the owed opponent swish-swishes (locks) before the give.
  Suggest the give still goes through (it is a debt from before the lock); flag it if that
  feels wrong.
- Also check [ENG-4](ENG-4.md) (open swap with matched-away cards) still holds.
