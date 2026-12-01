import type { ReactNode } from "react";

/** What a game screen reports when the level is over. */
export interface LevelEnd {
  won: boolean;
  stars: number;
  title: string;
  detail?: ReactNode;
}

export type OnEnd = (result: LevelEnd) => void;
