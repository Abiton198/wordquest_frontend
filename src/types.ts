export type Difficulty = "easy" | "medium" | "hard";

export interface Category {
  id: number | string;
  name: string;
  description?: string | null;
}

export interface Puzzle {
  id: number | string;
  title?: string;
  difficulty?: Difficulty | string;
  grid: string[][];
  word_list: string[];
}

export interface ValidationResult {
  is_correct?: boolean;
  correct?: boolean;
  valid?: boolean;
  word?: string | null;
  message?: string;
  detail?: string;
  [key: string]: unknown;
}

export interface FoundWord {
  word: string;
  cells: string[];
}

export interface CellPosition {
  row: number;
  col: number;
}