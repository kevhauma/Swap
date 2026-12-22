# ENG-5 · Starting pull, then rotate the starter

**Priority:** P1 · **Area:** Engine · **Type:** Feature

## User story

As a player, I want the starter decided by a card pull and then passed around the table, so the
same seat does not start every round.

## Description

Playtest feedback (2026-12-22): "I can't always be the one starting". Today seat 0 starts every
round. The first game after the lobby opens with a pull: every player taps to pull a card, the
highest starts. Later rounds rotate the starter clockwise until the room goes back to the lobby
([SRV-3](SRV-3.md)).

## Current situation (as-is)

- [game.ts:116](../packages/engine/src/game.ts#L116): `createGame` hard-codes `turn: 0`, so the
  first seat (whoever joined first) always starts.
- [game.ts:216](../packages/engine/src/game.ts#L216): once everyone peeked, the log says
  `${s.players[s.turn].name} starts`, always seat 0.
- [index.ts:203](../apps/server/src/index.ts#L203): the server's `start` handler keeps no
  memory of who started the previous round.

## Desired result (to-be)

- **Pull** (first game after the lobby only): a new phase before the peek. Each player taps to
  pull one card face up for everyone. Order is ace high: 2 lowest … 10, J, Q, K, A. Colour does
  not count. The pull uses a separate shuffled deck without Jokers, never the round's deck.
- Ties among the highest: only the tied players pull again, until one is highest.
- The highest puller starts; the log says who pulled what and who starts.
- **Rotate**: every later game in the room, in every match mode (also single round "Play
  again"), is started by the next seat clockwise from the previous starter, with no pull.
- Going back to the lobby clears the stored starter, so the next game pulls again.
- Bots and away seats (played by a bot) pull on their own.

## Acceptance criteria

- [x] `createGame` takes an optional starter seat; without one the game opens in the pull phase.
      (`options.starter` seat index in game.ts; `phase: 'pull'` and `GameState.pull` otherwise; the
      decided starter is kept as `GameState.starter`)
- [x] Nobody can peek, match or take turns during the pull. (one guard before the `apply` switch:
      "Pull a card first"; test "accepts no action other than pulling during the pull")
- [x] Ace-high order, no Jokers; ties re-pull among the tied players only. (`PULL_RANKS` 2 … K, A
      doubles as the pull deck's ranks; `Pull.tied` narrows to the tied highest, their cards cleared)
- [x] The server stores the last starter per room, passes the next seat on later games, and
      clears it when the room returns to the lobby. A seat that left is skipped. (the starter lives
      in the ended `room.game.starter`; `start` passes the next seat index from `room.seats`, so a
      seat no longer there is skipped; `toLobby` already sets `room.game = null`, so no extra field)
- [x] Bots pull (`bot.ts`). (pull when still in and not pulled; test "pull once when it is their
      pull, then wait"; the 30 bot-vs-bot games now all open with a pull and finish)
- [x] Pull messages are typed in `protocol.ts` / the engine `Action`; the server validates them.
      (`{ type: 'pull' }` in `Action`, carried by the existing `action` message; the server's `apply`
      rejects it outside the pull or from a player who does not pull now)
- [x] `GAME_OVERVIEW.md` section 5 gets a row: who starts (pull, then rotate). (row 11)
- [x] Engine tests cover: pull decides the starter, tie re-pull, pull ignores Jokers and ranks
      ace high, given starter skips the pull, no action other than pulling is accepted during it.
      (game.test.ts `starting pull (row 11)`, 5 tests)
- [x] Server test: second game rotates the starter; a game after the lobby pulls again.
      (index.test.ts "keeps the round-win tally …": round 1 pulls, round 2 and the new match rotate,
      a start after the lobby opens in `pull`)
- [x] `npm run check` passes. (tsc clean, 92 tests passed)
- [x] Verified live in the browser: two tabs pull, the highest starts, "Play again" rotates. (2026-12-22:
      K♥ beat Q♠ so Bob started; Play again had no pull and Alice started; back to lobby pulled again)

## Notes

- Randomness only through `Ctx`.
- Pulled cards are face up for everyone, so no hidden-information risk; card ids still random.
- Needs [SRV-3](SRV-3.md) for "back to lobby resets the pull"; until then a pull happens only on
  a room's first game.
