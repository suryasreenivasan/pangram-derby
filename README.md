# Pangram Derby

**26 letters taught themselves to walk. Now they race.**

[![Trailer preview: 24 copies of R flop and the best 12 stay, R walks after 2,640 tries, then R, K and M finish a race 0.05 seconds apart](docs/trailer-preview.webp)](https://suryasreenivasan.github.io/#trailer-pangram-derby)

[▶ Watch the trailer with sound](https://suryasreenivasan.github.io/#trailer-pangram-derby)

Every letter from A to Z is a small physical creature: stiff parts, hinges, and muscles with limited strength. Nobody animated them. Each one learned to cross a 10 m room by trial and error, and then all 26 line up and race in your browser.

Play it: https://suryasreenivasan.github.io/pangram-derby/

- **Race** all 26 on bumps, ramps, a rumpled rug or slippery polish. Click a letter to back it, follow it with the camera, and see the slow-motion finish and the podium.
- **Watch one letter learn.** A whole generation of 24 tries walks at once. Most flop, the best 12 light up, and they are blended into the parent of the next 24. Skip to generation 1, 5, 25 or the finished brain, at any speed.
- **Watch all 26 learn** side by side, one room each, generation by generation.
- **Open any letter** to see its very first try beside its finished walk, with its learning curve and footfall pattern.
- **Teach a letter yourself.** Training runs live on your device, starting from a random brain.

![The race: K leads across the rug, with M, O and R behind it](docs/race.jpg)

![The training room: 24 copies of R in generation 5, the best 12 outlined and the rest greyed out](docs/training.jpg)

![All 26 letters learning at once at generation 50](docs/wall.jpg)

## How it works

**Bodies.** Each letter is cut into 3 to 5 rigid parts joined by hinges ([js/letters.js](js/letters.js)). Hinges have hard stops, so a letter can bend but still reads as itself. Muscle strength is the same for every letter, per kilogram.

**Physics.** [js/sim.js](js/sim.js) is a 2D rigid-body engine written for this project: 120 steps a second, sequential impulses with warm starting, friction, joint motors and limits. The only thing that moves a letter is its muscles pushing against the floor. The simulation uses only `+ - * /` and square roots, which every browser rounds the same way, so a race should come out identical everywhere.

**Brains.** 25 to 65 numbers per letter. Thirty times a second the brain combines joint angles, floor contact, balance and a clock into one target angle per muscle. It can't see the floor ahead.

**Learning.** [js/learn.js](js/learn.js) is an evolution strategy (separable CMA-ES). Each generation tries 24 variations of the current brain for 10 seconds each and shifts towards the ones that got furthest. The first 40 generations are on bare boards; after that, every brain is also tried on two new random floors per generation. Tipping past 60° ends a try, which keeps the letters upright and readable. O has no wrong way up, so it is allowed to roll.

**Replays.** The training room shows the real training runs. Storing every brain would take tens of megabytes, so [data/replays.js](data/replays.js) keeps only the ranking of each generation (48 characters). The seed and the rankings are enough to rebuild every brain exactly. `dev/record.py` ran all 26 trainings again to make that file, and stopped if a single generation differed from the stored results.

**Drawing.** The 3D view ([js/gfx/](js/gfx)) uses three.js. It only reads the simulation, so the same race number gives the same race with or without it. Faces, red muscles, dust and scuffs follow real contacts and real muscle effort. There are three quality levels and it steps down by itself when frames get slow. Without WebGL 2 the original flat view is used. *Motion: Calm* turns off the gliding camera, slow motion and confetti, and is the default if your system asks for reduced motion.

**Races.** The race number seeds the floor, a starting drop of up to 3 cm, and where in its stride each letter begins. Nothing is scripted: the same race number always gives the same result, and a new one changes the order. It is not an even field: over 18 test races M won 13, R won 3 and K won 2, with about 16 letters finishing each time.

## Results

Each letter's brain was picked on 12 validation floors, then given an exam on 12 different floors it had never met (two of each floor type, 30 seconds allowed).

<!-- results -->
| Letter | First try (bare boards) | Finished walk (bare boards) | Exam floors crossed | Falls | Average time |
|---|---|---|---|---|---|
| M | fell at 1.7 m | crossed in 6.0 s | 12 of 12 | 0 | 7.4 s |
| K | 0.1 m | crossed in 6.5 s | 12 of 12 | 0 | 7.9 s |
| A | 12.0 m the wrong way | crossed in 8.9 s | 12 of 12 | 0 | 11.5 s |
| X | 3.0 m the wrong way | crossed in 11.2 s | 12 of 12 | 0 | 13.4 s |
| F | fell at 0.7 m | crossed in 17.4 s | 12 of 12 | 0 | 18.4 s |
| R | 2.4 m | crossed in 6.2 s | 11 of 12 | 1 | 8.7 s |
| H | 2.3 m the wrong way | crossed in 8.1 s | 11 of 12 | 1 | 10.5 s |
| O | 0.7 m the wrong way | crossed in 8.6 s | 11 of 12 | 0 | 10.7 s |
| Q | 0.9 m | crossed in 18.0 s | 11 of 12 | 0 | 19.4 s |
| S | fell at 0.5 m | crossed in 17.6 s | 11 of 12 | 1 | 19.6 s |
| Z | 0.7 m the wrong way | crossed in 19.0 s | 11 of 12 | 1 | 23.4 s |
| I | 7.0 m | crossed in 12.8 s | 10 of 12 | 2 | 13 s |
| N | 0.6 m the wrong way | crossed in 16.2 s | 10 of 12 | 2 | 16.9 s |
| C | 0.5 m the wrong way | crossed in 15.0 s | 10 of 12 | 2 | 17.2 s |
| W | fell at 2.2 m | crossed in 9.0 s | 9 of 12 | 3 | 10.7 s |
| E | fell at 0.4 m | crossed in 16.2 s | 9 of 12 | 3 | 16.7 s |
| G | 6.0 m | crossed in 10.0 s | 8 of 12 | 4 | 10.1 s |
| V | 0.8 m the wrong way | crossed in 16.9 s | 6 of 12 | 6 | 19.2 s |
| P | 3.5 m | crossed in 23.2 s | 6 of 12 | 1 | 23.6 s |
| B | 8.0 m the wrong way | crossed in 16.6 s | 5 of 12 | 7 | 17.0 s |
| T | fell at 0.6 m | crossed in 11.5 s | 4 of 12 | 7 | 11.5 s |
| Y | fell at 0.4 m | crossed in 24.2 s | 3 of 12 | 4 | 24.9 s |
| D | fell at 0.8 m | crossed in 23.2 s | 2 of 12 | 3 | 23.3 s |
| L | 0.0 m | 7.8 m | 0 of 12 | 2 | never, 5.2 m on average |
| U | 0.8 m the wrong way | 7.6 m | 0 of 12 | 1 | never, 4.3 m on average |
| J | fell at 0.4 m | 0.0 m | 0 of 12 | 3 | never, 0.2 m on average |
<!-- /results -->

Together they crossed 208 of 312 exam floors. Five letters (A, F, K, M, X) crossed all 12, and 23 of the 26 can cross. **J, L and U never learned to.** L and U shuffle in the right direction but too slowly, and J barely moves at all. They race anyway.

## Limits

- The world is flat and two-dimensional. Letters don't collide with each other and don't get tired.
- The bodies are not equal. Two legs beat one stem, and I chose where the joints go. J's first body couldn't even stand (its weight was outside its foot), so I redrew it.
- Letters that did badly on the first training run (B, C, D, G, J, L, P, T, U, V, X, Y) got two more fresh starts, and the better brain on the validation floors was kept. I chose who got extra starts after seeing exam results, so those letters had a second chance the others didn't.
- Bumps and falls are real problems: a letter that is perfect on bare boards may still trip in a race.
- Fast is not the same as graceful. The score rewards distance, so some gaits are hops or shuffles. F walks with a hard lean, and V lies so low on one arm that it can pass for an L.

## Run it

It is a static site with no build step and nothing to install. three.js is included in [vendor/three](vendor/three).

```
python serve.py           # then open http://127.0.0.1:8852
python dev/test.py        # all checks, in headless Edge or Chrome
python dev/train.py K     # retrain a letter from scratch
python dev/record.py K    # record that training run for the training room
python dev/shoot.py K     # film the link picture, a race and K's page as GIFs (needs ffmpeg)
```

The tests check that the same seed gives the same result, that your browser reproduces all 104 recorded training results bit for bit, that a walking letter never has more energy than its muscles put in, that nothing flies, sinks or comes apart, and that all 26 load, race and replay. They also rebuild sample generations of all 26 recorded runs and check that the ranking, the best and average distance and all four stored brains come out the same, and that a race drawn in 3D ends in exactly the same state as one that isn't drawn.

## Licence

MIT. See [LICENSE](LICENSE). three.js is also MIT, see [vendor/three/LICENSE](vendor/three/LICENSE).
