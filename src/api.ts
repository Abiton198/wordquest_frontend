import type { Category, Difficulty, Puzzle, ValidationResult } from "./types";

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "http://localhost:8000").replace(/\/$/, "");

async function request<T>(path: string, init?: RequestInit): Promise<T> {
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
    throw new Error(`Cannot reach the WordQuest API at ${API_BASE}. Check that the backend is running and VITE_API_BASE_URL is correct.`);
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
      typeof data === "object" && data !== null && "detail" in data
        ? String((data as { detail: unknown }).detail)
        : `Request failed (${response.status})`;
    throw new Error(detail);
  }
  return data as T;
}

function normaliseCategories(payload: unknown): Category[] {
  const list = Array.isArray(payload)
    ? payload
    : typeof payload === "object" && payload !== null
      ? ((payload as { items?: unknown[]; categories?: unknown[]; results?: unknown[] }).items
        ?? (payload as { categories?: unknown[] }).categories
        ?? (payload as { results?: unknown[] }).results
        ?? [])
      : [];

  return list
    .filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null)
    .map((item) => ({
      id: (item.id ?? item.category_id ?? item.uuid) as number | string,
      name: String(item.name ?? item.title ?? "Untitled category"),
      description: item.description == null ? null : String(item.description),
    }))
    .filter((item) => item.id !== undefined && item.id !== null);
}

export async function getCategories(): Promise<Category[]> {
  const payload = await request<unknown>("/api/v1/categories");
  return normaliseCategories(payload);
}

export async function generatePuzzle(categoryId: number | string, difficulty: Difficulty): Promise<Puzzle> {
  // The backend accepts a category_id and difficulty for dynamic generation.
  return request<Puzzle>("/api/v1/puzzles/generate", {
    method: "POST",
    body: JSON.stringify({ category_id: categoryId, difficulty }),
  });
}

export async function validateSelection(
  puzzleId: number | string,
  start: { row: number; col: number },
  end: { row: number; col: number },
): Promise<ValidationResult> {
  return request<ValidationResult>(`/api/v1/puzzles/${puzzleId}/validate`, {
    method: "POST",
    body: JSON.stringify({
      start_row: start.row,
      start_col: start.col,
      end_row: end.row,
      end_col: end.col,
    }),
  });
}

export async function healthCheck(): Promise<boolean> {
  try {
    await request<unknown>("/health");
    return true;
  } catch {
    return false;
  }
}