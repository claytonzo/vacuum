# Suck It!

Clean every house. Mind the dog.

**Play:** https://vacuum.fandre.com/

You are a vacuum cleaner. Each house has five floors, from the kitchen up to the attic. Suck up every bit of mess to move to the next house, while dodging what a vacuum should never run over.

| Keys | Action |
|---|---|
| Arrows or WASD | move; up or down at a staircase to take the stairs |
| Space | jump |
| X or Z | suction |
| P / Esc | pause |
| M | mute |
| Enter | start |

Phones and tablets get on-screen buttons.

## The game

- **Four vacuums:** Mini Buster (quick, tiny bag), Old Reliable (vintage upright that survives a hit), Cyclone 3000 (very long suction, runs hot) and Shop Beast (drinks puddles).
- **Mess:** dust, crumbs, cereal, popcorn, hair and hopping dust bunnies, which start small and then grow and speed up the longer you leave them.
- **Jump over:** dog poop (it gums up your wheels and slows you), LEGO bricks, toy blocks, rubber ducks, toy cars, bouncy balls, roller skates, mousetraps, puddles, banana peels (you skid), and socks and cords (they jam you).
- **The dogs:** one wanders in, squats, and leaves you something else to jump.
- **Trouble:** the Grime Monster and the cat.
- **Bag:** fills up as you clean. Empty it at the bin.
- **Power-ups:** coins, filters (shield) and batteries (turbo, and you can eat the monster).
- Houses get harder: more clutter, more visits from the dog, faster monsters, then two of them, and the power goes out.

## Keep playing

- **Upgrades:** after each house, pick one of three vacuum parts.
- **Stars:** clean the house, keep all your vacuums, and beat the clock.
- **Bosses:** every fourth house has a Giant Hairball.
- **Daily Clean:** the same houses for everyone, every day. Press up or down when choosing a vacuum, then C to copy your result.
- **Achievements:** ten to collect, saved in your browser.

## Classic

[`classic/`](https://vacuum.fandre.com/classic/) runs the original Atari 8-bit game, written in 6502 assembly (`classic/vacuum.asm`), on a small emulator in JavaScript. It needs no Atari ROMs.

## Development

No build step and no dependencies.

```sh
npm run serve                       # then open http://localhost:8123
npm test                            # needs Node 20 or later
atasm -oclassic/vacuum.xex classic/vacuum.asm   # only after editing the assembly
```
