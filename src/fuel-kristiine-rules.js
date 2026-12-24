// fuel-kristiine.js's rules for the street builder and the world: what stands where, with no scene and no mesh (src/place-rules.js)


// The Circle K at Kristiine keskus (Endla 45), where every game starts: built by hand from the 2024 orthophoto, the lidar
// height model (roof 6 to 7 m, shop 4 m) and street photos from Endla, not by the rule the other stations follow.
//   - the roof: 19.2 x 16.4 m, red fascia with a white line and an orange band under it, orange blocks on the two corners
//     towards Endla, a low grey metal roof on top, round steel columns;
//   - two pump rows across the roof (the cars drive through from the service road on the west to the forecourt on the
//     east), each one long island with two columns, two pumps and a pay terminal;
//   - the shop joins the roof's south side: dark cladding, a glazed front with the door under the roof, the car wash
//     ("AUTOPESU") in the east wing with its red portal;
//   - the price pylon on the corner of the lawn where the service road turns in from Endla.
// The frame: a runs from the roof's middle towards the shop (south), c to the west; o is the middle of the roof.
// The shop stands where the map's building stood (same walls), but the map's block and its photo walls are cut away
// (CUT, a box in the passage format of src/passages.js, added to the map's passages in world.js) and built here.

export const KRISTIINE = [ - 900.85, 1033.54 ]; // the roof's middle in fuel-data.json
