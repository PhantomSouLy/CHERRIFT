# Sakura Elegance – Cherry Skin Selector (PC)

Approved layout: left vertical roster, central independent scenery and character, right detail panel, bottom Skin / Weapon / Skill / Effect tabs. No circular platform.

Uses the existing Sakura Elegance tiered WebP pack, native skin selection/equip and canonical skin art. The independently replaceable generated backdrop is assets/ui/backgrounds/sakura-selector-pc.png. Parallax applies only to the scenery on mouse-driven desktop, and is off on Low, reduced-motion and phones. No gameplay stats are invented; the detail tabs expose existing data. The background file is a shared PNG pending dedicated WebP tier optimization.

## Layer isolation hotfix (116)
The stationary interior (`.sp-room`) and clipped arched window (`.sp-scene`) are independent. Only `.sp-scene-image` contains the replaceable castle scenery and receives parallax. Character art is above both background layers; there is no circular platform. The selector no longer references main-menu foreground artwork at any quality. Interior/window frame is a CSS-only interim treatment; the existing castle PNG remains the replaceable scenery. The active selector fits the app viewport, including landscape phone desktop mode. Only selector CSS/JS cache keys are changed.
