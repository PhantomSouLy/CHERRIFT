# Mage Cherry sprite pack

Game-ready RGBA sprite sheets for `mage_cherry`, based on the active in-game Base Cherry sprites. Mage artwork supplies the clothing and Bloom Staff design.

## Canonical set

- Cell size: 192×192 px
- Pivot: x=96, ground y=184
- Idle: 4 frames, 768×192 px, suggested 3 fps
- Walk: 6 frames, 1152×192 px, suggested 8 fps
- Ranged Attack: 6 frames, 1152×192 px, suggested 15 fps
- Walking Attack: 6 frames, 1152×192 px, 8 fps stride loop
- Skill: 6 frames, 1152×192 px, suggested 16 fps
- Directions: down, down_left, left, up_left, up, up_right, right, down_right
- Format: true RGBA PNG with a fully transparent background

The source poses have eight camera angles. Right-profile frames mirror the left profile cell by cell. The walk cycle uses alternating steps with the staff carried in hand. Idle uses four breathing frames from its direction's complete redraw.

## Combat animation

### Ranged Attack — single magical shot

Cherry draws back, aims the Bloom Staff along the shot direction, extends her grip and recovers.

### Skill — Magical Shot

Cherry raises the Bloom Staff, gathers with her free hand, then extends the staff in the cast direction.

Recommended gameplay targeting:

- Multiple enemies: the five projectiles spread among valid targets.
- Exactly one enemy: all five home toward that same enemy.
- No enemy: continue along the initial visual fan directions.

The character sheets contain Cherry and the Bloom Staff. The game draws the projectiles and spell effects separately.

## Gameplay metadata

- Passive: +5% HP recovery
- Ranged projectile count: 1
- Skill projectile count: 5
- Skill spread: symmetric fan/cone
- Homing behavior: all five may converge on one target

## Character lock

- Long peach-pink wavy hair with a brighter pink front accent strand
- Tall upright pink rabbit ears with white inner-base tufts and loop ahoge
- Warm brown/golden eyes
- White high-collar blouse and short ruffled white dress with pale-gold trim
- Dusty-rose capelet and long split pink mantle with gold piping
- Dark-brown double belts and gold-emblem spellbook at the right hip
- White ruffled socks and brown lace-up boots with pink bows
- Tall dark wooden staff with a crescent top, pink crystal orb and dangling gem
- No sword and no duplicate staff

## Compatibility aliases

`compatibility_cherrift/` contains `mage_cherry_attack_<direction>.png` aliases
of the canonical Ranged sheets for loaders that call the normal attack state
`attack`.

## Validation

`mage_cherry_validation.json` records all 40 canonical files and their SHA-256 hashes. Each frame fits inside a 192×192 RGBA cell and is aligned to the ground pivot.


