// Parts catalogue content. There's no database behind it yet: a category shows
// what kinds of part exist and sends the customer to a supplier.
//
// Photos live in public/parts/<name>.webp. To swap one, replace the file and
// keep the same name.

export type PartCategory = {
  id: string;
  name: string;
  photos: string[];
  types: string[];
  /** Hose assemblies go to the quote wizard; everything else to Ask a supplier. */
  quote?: boolean;
};

export type PartGroup = { name: string; categories: PartCategory[] };

export const PART_GROUPS: PartGroup[] = [
  {
    name: "Hose assemblies",
    categories: [
      {
        id: "hose-assemblies", name: "Hose assemblies", photos: ["hose-assembly"], quote: true,
        types: ["1-wire braid (SAE 100R1)", "2-wire braid (SAE 100R2)", "4-wire spiral (SAE 100R12)", "Pressure washer hose"],
      },
    ],
  },
  {
    name: "Adaptors",
    categories: [
      {
        id: "straight", name: "Straight adaptors", photos: ["straight"],
        types: ["Male × male nipples", "Male × female unions", "Female sockets", "Swivel female unions", "Reducing bushes"],
      },
      { id: "elbow-45", name: "45° elbows", photos: ["elbow-45"], types: ["Male × male", "Male × swivel female", "Female × female"] },
      { id: "elbow-90", name: "90° elbows", photos: ["elbow-90"], types: ["Male × male", "Male × swivel female", "Female × female"] },
      { id: "tees", name: "Tees", photos: ["tee"], types: ["Male × male × male", "Female × female × female", "Swivel female on the run", "Swivel female on the branch"] },
      { id: "crosses", name: "Crosses", photos: ["cross"], types: ["Male crosses", "Female crosses"] },
      { id: "bulkheads", name: "Bulkheads", photos: ["bulkhead"], types: ["Bulkhead adaptors", "Locknuts"] },
      { id: "banjos", name: "Banjos", photos: ["banjo-fitting", "banjo-bolt"], types: ["Banjo fittings", "Banjo bolts"] },
      { id: "plugs-caps", name: "Plugs and caps", photos: ["plug", "cap"], types: ["Plugs (male)", "Caps (female)", "Plug and cap kits"] },
    ],
  },
  {
    name: "Couplers and valves",
    categories: [
      { id: "quick-couplers", name: "Quick couplers", photos: ["coupler"], types: ["Flat face", "Poppet", "Pressure washer", "Dust caps and plugs"] },
      { id: "ball-valves", name: "Ball valves", photos: ["ball-valve"], types: ["2-way", "3-way"] },
    ],
  },
  {
    name: "Seals and accessories",
    categories: [
      { id: "seals", name: "Seals and O-rings", photos: ["bonded-seal", "o-ring"], types: ["Bonded seals", "O-rings", "ORFS face seals", "Flange seals"] },
      { id: "flanges", name: "Flanges and clamps", photos: ["blank-flange", "split-flange"], types: ["SAE split flanges Code 61", "SAE split flanges Code 62", "Blanking flanges", "Tube clamps"] },
      { id: "hose-protection", name: "Hose protection", photos: ["spiral-wrap", "spring-guard"], types: ["Burst sleeve", "Spiral wrap", "Spring guard", "Hose clamps"] },
      { id: "gauges", name: "Gauges and test points", photos: ["gauge", "test-point"], types: ["Test points", "Test hoses", "Pressure gauges"] },
    ],
  },
];

export function findPartCategory(id: string | null): PartCategory | undefined {
  return PART_GROUPS.flatMap((g) => g.categories).find((c) => c.id === id);
}
