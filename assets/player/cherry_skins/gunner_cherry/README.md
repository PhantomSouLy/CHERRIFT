# Gunner Cherry gameplay art

All gameplay sprite art was regenerated from the Gunner Cherry splash
illustrations. Base Cherry supplied the frame proportions, elevated game camera
and foot-contact reference. The pink bomber, chest bow, black harness, white
socks and pink-laced boots follow the Gunner splash. The game pistols use plain
grips without the splash charms.

- 33 horizontal RGBA strips with 192 × 192 cells and a shared (96, 184) pivot.
- Idle, Walk, Attack and Walk Attack have six frames for all eight headings.
- Walk and Walk Attack use the same phase order and continuous distance-based
  clock. Opposite boots lead the first and fourth poses. Several angles use
  separately generated half-cycles to draw the leg exchange clearly. Side
  and diagonal strides keep the short lower-body proportions of the chibi
  idle reference, including at the most extended foot contacts.
- Left, down-left and up-left mirror the respective right-facing strips,
  including the hair clip and thigh holster.
- Bullet Ballet uses eight asymmetric shooting poses to complete a turn. The
  pose angle follows the volley clock and returns to the starting direction
  before the cast finishes. The original 48 projectiles and cooldown are used.

Run `npm run test:gunner` to validate the sprite dimensions, walking phase,
full-circle turn, damage, cooldown and dispatch.
