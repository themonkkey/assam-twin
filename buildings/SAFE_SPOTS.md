# Safe spots: definition and selection (MODEL)

A safe spot is a place where people can stay dry through the worst flood we have seen this season, plus a safety margin, and that they can reach on foot on the chosen day. It is a planning aid, not an evacuation order.

## Inputs (30 m grid)
| Input | Source | Label |
|---|---|---|
| Ground height | FABDEM | data |
| Worst water of the season | per-cell max of all Sentinel-1 radar passes, carried 300 m into villages | MODEL |
| Water on the chosen day | radar pass / 4D tween | MODEL |
| Permanent water | Sentinel-1 | data |
| People | MoHFW 2025 population grid | data |
| Roads, bridges | OpenStreetMap | data |
| Schools, colleges, halls, govt offices | Overture Maps places (CDLA-Permissive-2.0) + OSM | data |
| Building height and footprint | building layer (Google height measured or estimated) | data / ASSUMED |

**Freeboard** F = ground height minus the level of the nearest worst-case water.
**Margin** is the extra height required above the worst water: 0.5, 1 (default) or 2 m, chosen in the UI.

## Tier 1: open high ground
All of these must hold:
1. F ≥ margin.
2. Slope ≤ 4°, so people can stand and camp there.
3. At least 60 m from the worst water edge, as a buffer against banks.
4. The patch is at least 3 connected cells (2,700 m²).

Room = 0.5 × area ÷ 3.5 m² per person. The 3.5 m² is the Sphere minimum covered space per person.

## Tier 2: shelter buildings
These are schools, colleges, community and prayer halls (including namghars), and government offices.

Each candidate is snapped to the building footprint that contains it, or to the nearest footprint within 40 m. That footprint gives the height and area.

A building counts as safe only if both hold:
- **A. Dry site:** F at the building ≥ margin. The site stays out of the worst water, so people can walk in and out, and food, water and medicine can reach them.
- **B. Reachable on foot today:** the walk-time search reaches the site on the chosen day.

A building standing in the worst water is **not** a safe spot, even if it has an upper floor. People on that floor would be trapped and could not move out.

If A holds but B fails, the building is shown as "safe building, boat access only" and no one is routed to it.
If A fails, it is shown as "not safe", with the reason (in the worst water, or the freeboard short of the margin).

Room = floors × footprint × 0.7 ÷ 3.5 m². The 0.7 is the share of a floor that is rooms, not walls and stairs.

Assumptions:
- Floors = height ÷ 3 m, rounded down (ASSUMED); used for room only.
- Footprint = 200 m² when no footprint is matched, or the match is under 60 m² (ASSUMED).

## Walking to safety
- The model runs a multi-source Dijkstra search from every safe cell and every safe shelter.
- Walking speed follows Tobler's hiking function on the FABDEM slope: 6 km/h × exp(−3.5 |s + 0.05|).
- Speed is 1.25 times faster on mapped roads.
- In water, speed is halved above 10 cm and quartered above 30 cm. Walking is blocked above 50 cm and in permanent water.
- Roads cross rivers, because bridges are often too narrow to show at 30 m.
- Each person goes to the safe spot that is fastest to reach.
- People with no dry route are **cut off** and need a boat.
- People with no route even in the dry season are on **river islands** (chars).

## Limits
- Overture covers only part of the schools. For Nalbari it has about 500 points, while UDISE lists more than 1,500 schools.
- ASDMA relief camps are published as counts per revenue circle, with no locations. They are a check on our numbers, not an input.
- Embankments, culverts and small bridges narrower than 30 m are not seen.

Code: `js/safe.js` (model), `src/sim25d_shelters.py` (candidate list), `index.html` (`safeShelters`, `safeDraw`).
