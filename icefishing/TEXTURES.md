# Textures to make

Everything here has no picture yet. In the game it shows as a magenta and black
block with its name. To add one, save it as `icefishing/assets/baked/<name>.png`
and reload: no code has to change.

**For all of them**

- PNG with a transparent background, seen from the side, feet or foundation on
  the lower edge, and no empty border. The picture is stretched to the size given
  ("in game"), so keep those proportions. 2 to 4 times as many pixels is good.
- Same style as what is already in `assets/baked`: painted, slightly chunky, dark
  outlines, light from the upper left.
- Creatures look to the **right**.
- **Sheet** means six frames of one walk, run or fly cycle in one picture,
  3 across and 2 down, all frames the same size, read left to right and then down.
  (See `zombie.png` and `polar_bear.png`.)
- No snow on anything that stands in the desert, the summer or the autumn.

## Creatures above the ground

| File | Kind | In game | What it is |
|---|---|---|---|
| `zombie_desert.png` | sheet | like `zombie.png` | Dried-out zombie of the desert: leathery skin, sun-bleached rags, sand in every fold |
| `zombie_frozen.png` | sheet | like `zombie.png` | Zombie of the far east: blue skin, icicles on the arms, covered in rime |
| `jackal.png` | sheet | 56 × 32 | Lean sand-coloured jackal, running (the wolf of the desert) |
| `brown_bear.png` | sheet | like `polar_bear.png` | Large brown bear, walking (summer and autumn) |

## Creatures below the ground

| File | Kind | In game | What it is |
|---|---|---|---|
| `mummy.png` | sheet | like `skeleton.png` | Shuffling mummy with loose bandages, dim golden eyes |
| `skeleton_frozen.png` | sheet | like `skeleton.png` | Skeleton guard in cracked blue ice, with an icy sword |
| `sand_slime.png` | sheet | like `frost_slime.png` | Slime made of wet sand, small bones inside, hopping |
| `moss_slime.png` | sheet | like `frost_slime.png` | Green slime with moss and tiny mushrooms, hopping |
| `sand_whelp.png` | sheet | 56 × 44 | Young desert dragon, flying: ochre scales, glowing orange throat |
| `snow_whelp.png` | sheet | 56 × 44 | Young snow dragon, flying: white fur and feathers, pale blue wings |
| `ice_whelp.png` | sheet | 56 × 44 | Young ice dragon, flying: see-through blue crystal scales |
| `sand_dragon.png` | sheet | 150 × 100 | Boss. Heavy desert dragon on four legs, folded wings, sandstone plates, glowing throat |
| `snow_dragon.png` | sheet | 150 × 100 | Boss. White furred dragon on four legs, antlers, frost on its breath |
| `ice_dragon.png` | sheet | 164 × 108 | Last boss. Huge spiked dragon of dark blue ice, white glowing eyes and cracks |

## Trees

| File | Kind | In game | What it is |
|---|---|---|---|
| `tree_summer.png` | single | 48 × 96 | Full green leaf tree, birch or oak |
| `tree_autumn.png` | single | 48 × 96 | The same tree in orange and red, a few bare branches |
| `tree_deep.png` | single | 48 × 96 | Black, nearly bare fir, bent under ice |
| `cactus.png` | single | 48 × 96 | Tall saguaro cactus with two arms |
| `palm.png` | single | 48 × 96 | Date palm, for the oasis at the fortress and the sea |

## Buildings and entrances

| File | Kind | In game | What it is |
|---|---|---|---|
| `fort.png` | single | 340 × 230 | Desert fortress: sandstone walls with battlements, two towers, an open arched gate, banners |
| `market.png` | single | 190 × 110 | Desert market: a row of stalls with striped cloth roofs, jars, carpets, lanterns |
| `portal.png` | single | 90 × 110 | Gate to another world: a ring of old stone with swirling blue-violet light |
| `sand_entrance.png` | single | 120 × 92 | Way into a tomb: half-buried sandstone door frame with carvings, dark inside |
| `grove_entrance.png` | single | 120 × 92 | Burrow between large roots, moss and mushrooms, dark inside |
| `hold_entrance.png` | single | 240 × 160 | Gate of a stronghold: black rock and ice, a dragon skull above the gate, dark inside |

Crypts and ice caves both use `crypt_entrance.png`, which is there already.

## Items

| File | Kind | In game | What it is |
|---|---|---|---|
| `dragon_scale.png` | single | 32 × 32 | One thick, shimmering scale |
| `dragon_blade.png` | single | 32 × 32 | Curved sword out of a dragon tooth, glowing edge. Drawn like `sword.png`: same angle, it is also held in the hand |
| `dragon_coat.png` | single | 32 × 32 | Long coat of dragon scales with a fur collar |

## Made by code, no picture needed

The ground (sand, sandstone, grass, leaves, moss, snow, ice), the shield, the
breath of dragons, rain, sand storms and the sky are drawn by the game itself.
The people one finds use the pictures of the players.
