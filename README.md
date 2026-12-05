# Carbon Filter Designer

Design a 3D-printable activated-carbon filter in your browser and download
the parts as STL. The filter is radial: air enters through a perforated outer
wall, passes a ring of carbon and leaves through a perforated inner wall to a
fan on the lid, which pulls the air through. The walls are either printed
wave-lattice grids or ready-made wire mesh (for example 1 × 1 mm stainless
steel) held in printed slots.

**Use it:** open `index.html` in a browser. It is a single static file (HTML,
JavaScript and WebAssembly). It needs no server or internet connection.

## Two ways to start

- **My fan:** pick a common PC fan (80, 92, 120, 140 or 200 mm), enter your own
  square fan, or use a round collar for a duct or inline fan. Enter the fan's
  data-sheet airflow (CFM, m³/h or L/min) and static pressure (mmH₂O, Pa or
  inH₂O). The tool sizes a filter for that fan. You can add a room to see how
  many air changes per hour it gives.
- **My room:** enter the volume (m³, ft³ or L) and how many air changes you
  want per hour or per minute. The tool sizes a filter for each common PC fan
  and recommends the one that moves enough air with the least carbon.

## What you get

- Airflow through the filter, contact time, pressure drop and the fan's
  working point. A chart shows where the fan curve crosses the filter's
  resistance.
- The amount of carbon in litres and kg. You can set the carbon type
  (granular or pellets), granule size (4 mm by default) and bulk density.
- Dimensions of every part, and STLs that print without supports.
- **Printed wave lattice** (three parts, printed upright):
  - **Outer grid**: a wave-lattice tube with a closed floor (the base) and a
    ring that locates the inner grid.
  - **Inner grid**: a wave-lattice tube that stands on the floor.
  - **Lid** (below).
- **Ready-made wire mesh** (four parts plus two pieces of mesh). Every part
  has a flat face on the bed:
  - **Base**: a floor with two slots, printed upright. The mesh tubes are
    glued into it.
  - **Outer lid**: a ring with the slot for the outer tube. It is glued on,
    and printed upside down (top face on the bed). Its inner edge is a 45°
    seat.
  - **Inner lid**: a plate over the whole carbon ring with the slot for the
    inner tube and the opening to the fan, printed upside down. Its 45° edge
    drops into the outer lid's seat, which centres and seals it with gasket
    tape. The tops of both lids are flush. It can stay unglued, so you can
    refill the carbon.
  - On both lids, the wall on the air side of the slot runs down the whole
    closed band at the top. Air cannot reach the settling gap without passing
    the carbon.
  - **Fan holder**: a flat plate with square walls the fan slots into. The fan
    rests on corner blocks 15 mm above the plate, so air spreads to the whole
    fan, and the blocks have pilot holes for optional screws. A round fan
    gets a collar instead. Four short pieces of 1.75 mm filament locate the
    holder on the inner lid.
  - **Mesh to cut**: the length and height of both pieces, including the
    seam overlap, from the mesh opening, wire diameter and overlap you enter.
    Only short parts are printed, so the filter can be taller than your
    printer. The mesh height limit (your sheet or roll width) takes the
    printer's place.
- **Lid (printed grids)**: one part that closes the carbon ring and is
  removable for refilling. Its two grooves take the grids' top rings, with a
  foam gasket. On top it carries the fan frame (a plenum with four pilot holes
  for M4 self-tapping screws) or a round collar.
- **Download all** saves a .zip with the STLs, a design sheet (text: parts,
  mesh cut list, assembly steps) and the settings (JSON).

## How the filter is sized

The model is the airflow calculation of the radial carbon filter project,
checked against it (same bed pressure drop and fan operating points).

- **Carbon bed:** Ergun equation, integrated over the radius. Typical void
  fraction and shape factor per carbon type.
- **Losses:**
  - printed grids: perforated-plate loss, 40 % open as measured on built
    grids
  - wire mesh: Idelchik's screen formula, from the open area
    (opening ÷ (opening + wire))²
  - fan inlet, and an optional exhaust duct
- **Fan:** a straight line from the maximum static pressure to the
  free-air flow. Real curves sag in the middle, so the flow is optimistic by
  about 10–20 %. That errs on the side of more carbon.
- **Height:** the perforated height is the larger of two values. One gives
  the target **contact time** (carbon volume ÷ airflow, default 0.2 s). The
  other lets the fan reach its **working point** (default 40 % of its
  free-air flow).
  - The working point is needed because, with a weak fan, a tiny filter also
    "meets" a contact time: it throttles the fan to a trickle.
- **Bed depth:** 7.5 × the granule size by default, at least 25 mm.
- **Inner diameter:** 0.75 × the fan size by default.
- **Fitting the printer:** if the filter is too tall, it first gets wider
  (larger inner diameter, up to the fan size), then deeper. If it is still
  too tall, the height is capped at your printer's height and the notes say
  what that costs.
- **Closed band at the top:** carbon settles and leaves a gap under the
  lid. Both grids stay closed at the top for the expected settling plus half
  the bed depth, so air cannot short-cut through the gap.
- **Grid openings:** half the granule size by default (2 mm for 4 mm carbon).
- **Mesh slots:** 8 mm deep. The lids' seat is 45° under a 1.2 mm vertical edge, with 0.3 mm clearance. Each is twice the mesh thickness wide (for the
  seam overlap), plus 0.3 mm clearance on each side. The mesh is taken as twice
  the wire diameter thick.

The grids use the wave lattice from the
[Wave Tube Generator](https://github.com/Dthgrnds/wave-wall-tool)
(`wavetube.js`). It prints as closed loops and was test-printed in PETG with a
0.6 mm nozzle.

## Files

- `filtercalc.js`: sizing calculation (no DOM, no geometry; runs in Node).
- `filterparts.js`: the parts for both wall types, on manifold-3d.
- `wavetube.js`: wave-lattice tube core, copied from the Wave Tube Generator.
- `src/index.html`: the page (form, 3D view, chart, downloads).
- `vendor/`: three.js r128 and manifold-3d 3.5.5, with their licenses.
- `build.py`: inlines everything into `index.html` (`python3 build.py`, standard
  library only).
- `test/`: Node checks:
  - `calc-check.mjs` compares the calculation with the Python reference
    and prints a design per fan.
  - `parts-check.mjs` builds the parts and checks that they are closed
    solids of the expected size.
  - `export-stl.mjs` writes the STLs.

## Status

This is the first working version. Still to come:

- Explanations of the inputs, such as how the fan size or granule type
  affects performance.
- Warnings about the limits of the calculation. It uses typical properties
  of activated carbon. Real carbons differ, and different carbons capture
  different VOCs.

## Licenses

- This tool: MIT (`LICENSE`).
- Bundled: [three.js](https://threejs.org) r128 (MIT) and
  [manifold-3d](https://github.com/elalish/manifold) 3.5.5 (Apache-2.0); see
  `licenses/`.
