# Vacuum

Clean every room. Mind the dog.

**Play:** https://claytonzo.github.io/vacuum/

You are a vacuum cleaner. Suck up every bit of mess to move to the next room, while dodging what a vacuum should never run over.

| Keys | Action |
|---|---|
| Arrows or WASD | move, climb ladders |
| Space | jump |
| X or Z | suction |
| P / Esc | pause |
| M | mute |
| Enter | start |

Phones and tablets get on-screen buttons.

## The game

- **Four vacuums:** Mini Buster (quick, tiny bag), Old Reliable (vintage upright that survives a hit), Cyclone 3000 (very long suction, runs hot) and Shop Beast (drinks puddles).
- **Mess:** dust, crumbs, cereal, popcorn, hair and hopping dust bunnies.
- **Hazards:** dog poop, LEGO bricks, puddles and clogging socks. Jump them.
- **Trouble:** the Grime Monster, the dog (who leaves fresh poop) and the cat.
- **Bag:** fills up as you clean. Empty it at the bin.
- **Power-ups:** coins, filters (shield) and batteries (turbo, and you can eat the monster).
- Rooms get harder: more mess and hazards, faster monsters, then two of them, and the lights go out in the basement.

## Classic

[`classic/`](https://claytonzo.github.io/vacuum/classic/) runs the original Atari 8-bit game, written in 6502 assembly (`classic/vacuum.asm`), on a small emulator in JavaScript. It needs no Atari ROMs.

## Development

No build step and no dependencies.

```sh
npm run serve                       # then open http://localhost:8123
npm test                            # needs Node 20 or later
atasm -oclassic/vacuum.xex classic/vacuum.asm   # only after editing the assembly
```
