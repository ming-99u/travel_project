import type { TripState } from "@/lib/types";

export interface TabProps {
  state: TripState;
  update: (mutator: (draft: TripState) => void) => void;
}
