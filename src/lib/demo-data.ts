// Welcome-screen figures, derived from the simulated dataset so both screens agree.
import { DAM_COUNT, INSTRUMENTS, QUAKES } from "./ewim-data";

const latest = QUAKES[0];

export const DEMO_SUMMARY = {
  instruments: INSTRUMENTS.length,
  dams: DAM_COUNT,
  latest: {
    magnitude: latest.mag,
    place: latest.place,
    depthKm: latest.depthKm,
  },
} as const;
