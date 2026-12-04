# Gunner Cherry gameplay art

The Gunner costume is fitted to the Base Cherry gameplay sheets. The Base
Cherry production prompts and finished 192 × 192 frames supplied the camera,
short chibi legs, body scale and foot-contact reference. The Gunner splash art
supplied the wardrobe and weapon shapes.

- Idle, Walk, Attack and Walk Attack use six frames for each of the eight
  directions. Walking and moving fire share a distance-driven clock.
- In Idle 2, Cherry lifts one pistol, looks at it, smiles and lowers it.
  The six-frame animation has eight directions and plays for 1.2 seconds
  after eight seconds of uninterrupted idle. Moving, firing or casting cancels it.
- Separate whole-figure poses were generated for the opposite foot contact in
  front and side views. The short stride and the head anchor carry through
  the two phases. The straight rear walk mirrors its three-pose half-cycle
  for the opposite foot contact.
- Left, down-left and up-left mirror their right-facing counterparts.
- Bullet Ballet has two eight-frame strips, one for a standing cast and one
  for a moving cast. Each follows the same clockwise headings as the firing
  clock and returns to the cast heading. Motion continues during a moving cast.
- All cells are 192 × 192 RGBA with a pivot at (96, 184).

Run `npm run test:gunner` to check the sheet contract, phase continuity,
standing and moving spin selection, and the 48-shot volley.
