# SRV-3 · Back to lobby after a round

**Priority:** P2 · **Area:** Server · **Type:** Feature

## User story

As a player, I want to go back to the lobby after a round, so we can change settings (match
mode, hard mode, deck, bots) without making a new room.

## Description

Playtest feedback (2026-12-22). After a round the only way on is "Play again" / "Next round",
which restarts with the same settings. A "Back to lobby" button sends everyone back to the lobby.

## Current situation (as-is)

- [App.tsx:158](../apps/web/src/App.tsx#L158): `playAgain` resends `start` with the current
  settings; the lobby only shows while `room.view` is null.
- [Board.tsx:351](../apps/web/src/Board.tsx#L351): the end-of-round button is the only exit.
- [index.ts:203](../apps/server/src/index.ts#L203): the server never clears `room.game` or
  `room.tally`; `removeBot` refuses once a game was played
  ([index.ts:195](../apps/server/src/index.ts#L195)).

## Desired result (to-be)

- After a round ends, everyone sees a "Back to lobby" button next to "Play again".
- Anyone can press it (there is no host, same as Start).
- The server clears the game and the match tally; every client shows the lobby; the next Start
  begins a new match (and a starting pull, [ENG-5](ENG-5.md)).
- Bots can be added and removed again in the lobby.

## Acceptance criteria

- [ ] New `lobby` client message, typed in `protocol.ts`; rejected while a round is running.
- [ ] Server clears `room.game`, `room.tally` (and the stored starter from ENG-5).
- [ ] Away seats: decide whether they drop back to offline humans (see Notes); test it.
- [ ] Lobby prefills the last used settings.
- [ ] Server test: `lobby` mid-round is rejected; after a round it resets game and tally.
- [ ] `npm run check` passes.
- [ ] Verified live in the browser: two tabs, finish a round, back to lobby, change settings,
      start again.

## Notes

- Away seats (human seats played by a bot) need care: in the lobby they should stay human seats,
  not become removable bots.
