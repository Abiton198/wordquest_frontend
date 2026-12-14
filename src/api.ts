import type {
  Category,
  Difficulty,
  Puzzle,
  ValidationResult,
} from "./types";

/**
 * Represents a vocabulary entry returned by the backend.
 *
 * The definition can be null because some imported vocabulary entries
 * may not have a definition in the source dataset.
 */
export interface VocabularyWord {
  id?: number | string;
  word: string;
  definition?: string | null;
  clue?: string | null;
  language?: string;
}

/**
 * Base URL for the deployed or local WordQuest API.
 *
 * In production, configure VITE_API_BASE_URL in the frontend hosting
 * environment. The localhost URL is only a development fallback.
 */
const API_BASE = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000"
).replace(/\/$/, "");

/**
 * Sends an HTTP request to the WordQuest backend.
 *
 * Responsibilities:
 * - Adds JSON headers.
 * - Converts JSON responses into typed data.
 * - Extracts backend error messages where available.
 * - Provides a clear message when the API cannot be reached.
 *
 * @param path - API endpoint path, relative to API_BASE.
 * @param init - Optional fetch configuration.
 * @returns The parsed response in the requested type.
 */
async function request<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers || {}),
      },
    });
  } catch {
    throw new Error(
      `Cannot reach the WordQuest API at ${API_BASE}. Check that the backend is running and VITE_API_BASE_URL is correct.`,
    );
  }

  const raw = await response.text();
  let data: unknown = null;

  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    data = raw;
  }

  if (!response.ok) {
    const detail =
      typeof data === "object" &&
        data !== null &&
        "detail" in data
        ? String((data as { detail: unknown }).detail)
        : `Request failed (${response.status})`;

    throw new Error(detail);
  }

  return data as T;
}

/**
 * Converts the category response into the frontend Category format.
 *
 * This supports either a direct array or common paginated response
 * formats, allowing the frontend to tolerate minor API changes.
 */
function normaliseCategories(payload: unknown): Category[] {
  const list = Array.isArray(payload)
    ? payload
    : typeof payload === "object" && payload !== null
      ? (
        payload as {
          items?: unknown[];
          categories?: unknown[];
          results?: unknown[];
        }
      ).items ??
      (
        payload as { categories?: unknown[] }
      ).categories ??
      (
        payload as { results?: unknown[] }
      ).results ??
      []
      : [];

  return list
    .filter(
      (item): item is Record<string, unknown> =>
        typeof item === "object" && item !== null,
    )
    .map((item) => ({
      id: String(item.id ?? item.category_id ?? item.uuid),
      name: String(item.name ?? item.title ?? "Untitled category"),
      description:
        item.description == null
          ? null
          : String(item.description),
    }))
    .filter(
      (item) => item.id !== undefined && item.id !== null,
    );
}

/**
 * Retrieves all active categories available to the game.
 */
export async function getCategories(): Promise<Category[]> {
  const payload = await request<unknown>("/api/v1/categories");
  return normaliseCategories(payload);
}

/**
 * Retrieves approved vocabulary entries for a category.
 *
 * The backend endpoint returns Word records, including their definitions.
 * The frontend uses this data to display the meaning popup when a player
 * clicks a word in the puzzle's word list.
 *
 * @param categoryId - ID of the category used to generate the puzzle.
 * @returns Vocabulary entries with their available definitions.
 */
export async function getCategoryWords(
  categoryId: number | string,
): Promise<VocabularyWord[]> {
  const payload = await request<unknown>(
    `/api/v1/categories/${encodeURIComponent(String(categoryId))}/words`,
  );

  if (!Array.isArray(payload)) {
    throw new Error("The vocabulary response from the API is invalid.");
  }

  return payload
    .filter(
      (item): item is Record<string, unknown> =>
        typeof item === "object" && item !== null,
    )
    .map((item) => ({
      id: item.id as number | string | undefined,
      word: String(item.word ?? ""),
      definition:
        item.definition == null
          ? null
          : String(item.definition),
      clue: item.clue == null ? null : String(item.clue),
      language:
        item.language == null
          ? undefined
          : String(item.language),
    }))
    .filter((item) => item.word.length > 0);
}

/**
 * Requests a dynamically generated puzzle for the selected category
 * and difficulty.
 */
export async function generatePuzzle(
  categoryId: number | string,
  difficulty: Difficulty,
): Promise<Puzzle> {
  return request<Puzzle>("/api/v1/puzzles/generate", {
    method: "POST",
    body: JSON.stringify({
      category_id: categoryId,
      difficulty,
    }),
  });
}

/**
 * Sends the player's selected grid coordinates to the backend.
 *
 * The backend determines whether the selected straight line matches
 * a word in the puzzle. The frontend does not independently decide
 * whether a selection is correct.
 */
export async function validateSelection(
  puzzleId: number | string,
  start: { row: number; col: number },
  end: { row: number; col: number },
): Promise<ValidationResult> {
  return request<ValidationResult>(
    `/api/v1/puzzles/${puzzleId}/validate`,
    {
      method: "POST",
      body: JSON.stringify({
        start_row: start.row,
        start_col: start.col,
        end_row: end.row,
        end_col: end.col,
      }),
    },
  );
}

/**
 * Checks whether the backend health endpoint is responding.
 *
 * This is useful for displaying API connection status without
 * interrupting the game.
 */
export async function healthCheck(): Promise<boolean> {
  try {
    await request<unknown>("/health");
    return true;
  } catch {
    return false;
  }
}