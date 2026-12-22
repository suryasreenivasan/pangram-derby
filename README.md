# Pangram Derby

**26 letters taught themselves to walk. Now they race.**

![All 26 letters racing across a bumpy floor, each in its own lane](docs/race.gif)

Every letter from A to Z is a small physical creature: stiff parts, hinges, and muscles with limited strength. Nobody animated them. Each one learned to cross a 10 m room by trial and error, and then all 26 line up and race in your browser.

Play it: https://suryasreenivasan.github.io/pangram-derby/

- **Race** all 26 on bumps, ramps, a rumpled rug or slippery polish. Pick a favourite, follow it with the camera, replay the race, and see the photo finish.
- **Open any letter** to watch its very first try beside its finished walk, with its learning curve and footfall pattern.
- **Teach a letter yourself.** Training runs live on your device, starting from a random brain.

![One letter's first try, its brain after 5 and 25 generations, and its finished walk](docs/letter-K.gif)

## How it works

**Bodies.** Each letter is cut into 3 to 5 rigid parts joined by hinges ([js/letters.js](js/letters.js)). Hinges have hard stops, so a letter can bend but still reads as itself. Muscle strength is the same for every letter, per kilogram.

**Physics.** [js/sim.js](js/sim.js) is a 2D rigid-body engine written for this project: 120 steps a second, sequential impulses with warm starting, friction, joint motors and limits. The only thing that moves a letter is its muscles pushing against the floor. The simulation uses only `+ - * /` and square roots, which every browser rounds the same way, so a race should come out identical everywhere.

**Brains.** 25 to 65 numbers per letter. Thirty times a second the brain combines joint angles, floor contact, balance and a clock into one target angle per muscle. It can't see the floor ahead.

**Learning.** [js/learn.js](js/learn.js) is an evolution strategy (separable CMA-ES). Each generation tries 24 variations of the current brain for 10 seconds each and shifts towards the ones that got furthest. The first 40 generations are on bare boards; after that, every brain is also tried on two new random floors per generation. Tipping past 60° ends a try, which keeps the letters upright and readable. O has no wrong way up, so it is allowed to roll.

**Races.** The race number seeds the floor, a starting drop of up to 3 cm, and where in its stride each letter begins. Nothing is scripted: the same race number always gives the same result, and a new one usually doesn't.

## Results

Each letter's brain was picked on 12 validation floors, then given an exam on 12 different floors it had never met (two of each floor type, 30 seconds allowed).

<!-- results -->
<!-- /results -->

SUMMARY

## Limits

- The world is flat and two-dimensional. Letters don't collide with each other and don't get tired.
- The bodies are not equal. Two legs beat one stem, and I chose where the joints go. J's first body couldn't even stand (its weight was outside its foot), so I redrew it.
- Letters that did badly on the first training run (B, C, D, G, J, L, P, T, U, V, X, Y) got two more fresh starts, and the better brain on the validation floors was kept.
- Fast is not the same as graceful. The score rewards distance, so some gaits are hops or shuffles.

## Run it

It is a static site with no build step and no dependencies.

```
python serve.py           # then open http://127.0.0.1:8852
python dev/test.py        # all checks, in headless Edge or Chrome
python dev/train.py K     # retrain a letter from scratch
python dev/shoot.py K     # film the GIFs again (needs ffmpeg)
```

The tests check that the same seed gives the same result, that your browser reproduces all 104 recorded training results bit for bit, that a walking letter never has more energy than its muscles put in, that nothing flies, sinks or comes apart, and that all 26 load, race and replay.

## Licence

MIT. See [LICENSE](LICENSE).
