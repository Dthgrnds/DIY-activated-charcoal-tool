# Carbon Filter Designer

Design a 3D-printable activated-carbon filter in your browser and download
the parts as STL. The filter is radial: air enters through a perforated outer
wall, passes a ring of carbon and leaves through a perforated inner wall to a
fan on the lid, which pulls the air through. The walls are either printed
wave-lattice grids or ready-made wire mesh (for example 1 × 1 mm stainless
steel) held in printed slots.

**Use it:** open `index.html` in a browser. It is a single static file (HTML,
JavaScript and WebAssembly). It needs no server or internet connection.

## Simple mode

The page opens in **Simple** mode: three questions and a plain answer.

1. **What is the filter for?** Room or workshop, room with 3D printers, FDM
   printer enclosure (warm chamber, ASA/ABS/PC), resin printer and curing
   station (a cabinet or tent; the wash station's IPA is the main load),
   grow tent, or your own target. The use sets the air changes per hour and
   whether the air goes back into the space or outside; then enter the size
   of the space.
2. **Which fan?** A common PC fan, a 100 or 150 mm inline duct fan, your own,
   or "recommend one for me". The recommendation takes a PC fan when one
   reaches the target; otherwise an inline duct fan (about ten times the
   pressure, so far more air through the same carbon), and it says why. When
   no fan reaches the target with one printable filter, the answer says how
   many filters it would take.
3. **What charcoal?** Type and granule size, and optionally how much you
   have: the filter is then sized to hold it, with a note on how that
   compares with what the space needs. Left empty, the tool says how much
   to buy.

The answer is one sentence, then four cards (cleaning, fan, charcoal,
printing), each with a verdict and an explanation that opens. The cleaning
card shows your filter on a scale against rough ballpark figures, each
linked to its source and labelled with how strong it is: at least 5 air
changes per hour for occupied rooms (CDC, Harvard Healthy Buildings), 6–8 in
rooms with 3D printers (EPFL), and 20–60 for grow tents (grow-shop guides).
The targets for printer enclosures (30 per hour) and resin cabinets (20 per
hour) are the tool's own assumptions; there is no published standard. Notes
per use cover heat, what carbon catches and when to replace it. **Open in the
full designer** carries everything across.

## Full designer

Every setting, the 3D view, STL downloads, filament and print time.

- **My fan:** pick a common PC fan (80, 92, 120, 140 or 200 mm), enter your own
  square fan, or use a round collar for a duct or inline fan. Enter the fan's
  data-sheet airflow (CFM, m³/h or L/min) and static pressure (mmH₂O, Pa or
  inH₂O). The tool sizes a filter for that fan. You can add a room to see how
  many air changes per hour it gives.
- **My room:** enter the volume (m³, ft³ or L) and how many air changes you
  want per hour or per minute. The tool sizes a filter for each common PC fan
  and recommends the one that moves enough air with the least carbon.
- **Carbon you have:** sizes the filter to hold it (fan at full speed).
- **Filtered air goes:** back into the space (many short passes) or outside
  (one pass, so the contact time per pass applies).

## How much carbon, and why

Behind a fan, the carbon needed is set less by the contact time than by the
fan's pressure. Roughly, carbon ≈ airflow × bed depth² ÷ fan pressure: the
air must cross the bed slowly enough for the fan to push it through, so a weak
fan needs a large, thin bed. A PC fan builds 10–35 Pa; an inline duct fan
200–500 Pa. The tool picks the bed depth (from about five granules up) that
needs the least carbon while meeting the contact time and the fan's working
point.

Checked against a commercial grow filter: a Can-Lite 4" holds 2.6 kg for
425 m³/h (about 6 g of carbon per m³/h, 0.05 s at its rated flow). With the
100 mm inline duct fan preset the tool comes to about 5 g per m³/h; with
PC fans 15–25 g per m³/h, because of their low pressure.

## What you get

- Airflow through the filter, contact time, pressure drop and the fan's
  working point. A chart shows where the fan curve crosses the filter's
  resistance.
- The amount of carbon in litres and kg. You can set the carbon type
  (granular or pellets), granule size (4 mm by default) and bulk density.
- Dimensions of every part, and STLs that print without supports.
- **Walls**, one of:
  - **Printed wave lattice** (printed upright):
    - **Outer grid**: a wave-lattice tube with a closed floor (the base) and
      a ring that locates the inner grid.
    - **Inner grid**: a wave-lattice tube that stands on the floor.
  - **Ready-made wire mesh**:
    - **Base**: a floor with two slots, printed upright. The rolled mesh
      tubes are glued into it.
    - **Mesh to cut**: the length and height of both pieces, including the
      seam overlap, from the mesh opening, wire diameter and overlap you
      enter. Only short parts are printed, so the filter can be taller than
      your printer. The mesh height limit (your sheet or roll width) takes
      the printer's place.
- **Lid**, three parts for both wall types. Every part has a flat face on
  the bed and prints without supports:
  - **Outer lid ring**: a slot over the top of the outer grid or mesh, printed
    upside down (top face on the bed). Its inner edge is a 45° seat.
  - **Inner lid ring**: a plate over the whole carbon ring with the slot for
    the inner grid or mesh and the opening to the fan, printed upside down.
    Its 45° edge drops into the outer ring's seat, which centres and seals it
    with gasket tape. The tops of both rings are flush. It can stay unglued,
    so you can refill the carbon.
  - With mesh, the wall on the air side of each slot runs down the whole
    closed band at the top, so air cannot reach the settling gap without
    passing the carbon. Printed grids have that closed band themselves.
  - **Fan holder**: a flat plate with square walls the fan slots into. The
    fan rests on four small corner posts 15 mm above the plate, outside the
    blades, so air reaches the whole fan. The posts have pilot holes for
    optional M4 screws. A round fan gets a collar instead. Four short pieces
    of 1.75 mm filament locate the holder on the inner lid ring.
- **Filament and print time** per part and in total, for a 0.4, 0.6 or
  0.8 mm nozzle and your hotend's maximum flow (mm³/s). The parts are cut
  into layers like a slicer would: a skin two lines wide and solid top and
  bottom layers, 15 % infill inside, and the lattice strips solid. The
  print time comes from the plastic and an effective flow, limited by both
  the hotend and the print speed for the line size. It was fitted to
  41 OrcaSlicer estimates (Flashforge Adventurer 5M profile, PETG, layers
  half the nozzle): filament within 3 % and time within 8 % on average,
  worst case 18 %. With a standard hotend (about 12 mm³/s for PETG), a larger
  nozzle saves little time and uses more plastic; it pays off with a
  high-flow hotend.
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
  the target **contact time** (carbon volume ÷ airflow, default 0.1 s, as commercial grow-room and kitchen odour filters are rated). The
  other lets the fan reach its **working point** (default 40 % of its
  free-air flow).
  - The working point is needed because, with a weak fan, a tiny filter also
    "meets" a contact time: it throttles the fan to a trickle.
- **Sized for a room:** when you enter a room (in either mode) that needs
  less air than the fan moves, you choose how the fan runs:
  - **Full speed, thin bed** (the default, no controller needed). Per hour,
    the air spends *air changes × contact time per pass* in the carbon. That
    is the carbon volume ÷ the room volume, whatever the airflow. So the
    filter holds the carbon for your contact time at your air changes, and
    the fan runs flat out through it: many short passes instead of a few
    long ones. Short passes use the carbon well, and the amount of carbon
    sets how long it lasts. The bed is thin (5 granules, at least 10 mm) so
    the fan is not throttled, and tall enough for the fan's working point.
    Finer carbon does not help here: the resistance grows with bed depth ÷
    granule size². The page shows the contact time per hour.
  - **Slowed** (PWM or a speed controller). The filter is sized for the
    room's airflow and the tool tells you the fan speed. By the fan laws, at
    a share k of full speed a fan moves k × its airflow at k² × its pressure.
    The filter is tall enough for the contact time at that airflow, and for
    the fan to reach it at no more than 70 % speed. The rest is reserve, for
    the straight-line model's optimism and for dust in the carbon. In room
    mode, fans that would have to run slower than 30 % come last.
  - Either way, the room design is used only when it needs less carbon than
    the full-speed design for the fan.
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
- **Lid rings:** the seat between them is 45° under a 1.2 mm vertical edge, with 0.3 mm clearance. Their slots are 4 mm deep
  on printed grids and 8 mm on mesh.
- **Mesh slots:** 8 mm deep, each twice the mesh thickness wide (for the
  seam overlap), plus 0.3 mm clearance on each side. The mesh is taken as twice
  the wire diameter thick.

The grids use the wave lattice from the
[Wave Tube Generator](https://github.com/Dthgrnds/wave-wall-tool)
(`wavetube.js`). It prints as closed loops and was test-printed in PETG with a
0.6 mm nozzle.

## Files

- `filtercalc.js`: sizing calculation (no DOM, no geometry; runs in Node).
- `filterparts.js`: the parts for both wall types, on manifold-3d.
- `printest.js`: filament and print-time estimate.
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
  - `print-check.mjs` compares the filament and print-time estimate with
    the OrcaSlicer reference values (`--fit` refits the speed constants).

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
