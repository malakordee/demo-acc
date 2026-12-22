// Welcome-screen figures, derived from the simulated dataset so both screens agree.
import { INSTRUMENTS, LARGE_COUNT, QUAKES, RESERVOIR_COUNT } from "./ewim-data";

const latest = QUAKES[0];

export const DEMO_SUMMARY = {
  instruments: INSTRUMENTS.length,
  dams: LARGE_COUNT,
  reservoirs: RESERVOIR_COUNT,
  latest: {
    magnitude: latest.mag,
    place: latest.place,
    depthKm: latest.depthKm,
  },
} as const;
