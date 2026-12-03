# Gunner Cherry – Base Cherry sprite rework

The optimized Gunner Cherry splash art defines the costume and the two pistols.
Base Cherry defines the chibi proportions, gameplay camera, cell dimensions and
sole registration. The legacy Gunner strips provide reference for both shots
and Bullet Ballet.

- 192 × 192 RGBA cells, horizontal strips, pivot x=96 and sole y=184.
- Idle, Walk, Attack and Walk Attack have six frames for all eight directions.
- Left, down-left and up-left mirror their right-facing counterparts, including
  the hair clip and other asymmetric details.
- Bullet Ballet has eight distinct headings in a single strip. Runtime advances
  through it from the cast heading over the original 0.8-second cast.
- The walking phase follows the distance travelled and continues through
  moving shots. The projectile clock stays independent of the sprite phase.
- The engine renders the existing gunfire effects. The new sprites contain
  only the character and her two pistols.

The original Gunner art and strips live in
`assets/player/skins/gunner_cherry/`. Run `npm run test:gunner` to validate
sprite dimensions, direction selection and combat behavior.
