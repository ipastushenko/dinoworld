/** Things the game loop finds out every frame, read by small animated parts of the scene. */
export const frameState = {
  /** Id of the building the hero stands in, or null. */
  insideBuilding: null as string | null,
  /** 0 at night … 1 at noon. */
  daylight: 1,
  /** Id of the wild dinosaur the dart gun aims at. */
  target: null as string | null,
};
