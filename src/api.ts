
import type {
  Category,
  Difficulty,
  Puzzle,
  PuzzleProgress,
  ValidationResult,
} from "./types";

/**
 * Represents a vocabulary entry returned by the backend.
 */
export interface VocabularyWord {
  id?: number | string;
  word: string;
  definition?: string | null;
  clue?: string | null;
  language?: string;
}

/**
 * Guest-device registration response.
 *
 * The raw device token is returned only when the backend creates
 * a new device. When recovering an existing device, the frontend
 * retains and reuses the previously stored token.
 */
export interface GuestSession {
  device_id: string;
  device_token: string | null;
  free_plays_total: number;
  free_plays_used: number;
  free_plays_remaining: number;
}

/** Current status of the registered guest device. */
export interface DeviceStatus {
  device_id: string;
  registered: boolean;
  linked_to_account: boolean;
  free_plays_total: number;
  free_plays_used: number;
  free_plays_remaining: number;
}

/**
 * Authenticated player's token wallet.
 *
 * The backend is the source of truth for all wallet balances.
 * puzzle_equivalent includes both whole tokens and allocated
 * puzzle credits that have not yet been used.
 */
export interface WalletRead {
  balance: number;
  puzzle_credits_remaining: number;
  puzzles_per_token: number;
  puzzle_equivalent: number;
  currency: string;
}


/**
 * Returned immediately after voucher creation.
 * The plaintext code is only returned once.
 */
export interface VoucherCreatedRead {
  id: string;
  mode: "token_voucher";
  label: string | null;
  voucher_tokens: number;
  is_active: boolean;
  expires_at: string | null;
  created_at: string;
  code: string;
}

/** Voucher history item belonging to the signed-in account. */
export interface VoucherRead {
  id: string;
  label: string | null;
  voucher_tokens: number;
  is_active: boolean;
  expires_at: string | null;
  revoked_at: string | null;
  created_at: string;
  redeemed_at: string | null;
  redeemed_by_display_name: string | null;
  status: "active" | "redeemed" | "revoked" | "expired";
}

/** Result returned after a successful voucher redemption. */
export interface VoucherRedeemRead {
  success: boolean;
  message: string;
  tokens_transferred: number;
  owner_display_name: string | null;
}

/** Response returned by an access-code management action. */
export interface AccessCodeActionRead {
  success: boolean;
  message: string;
  refunded_credits: number;
}


/** A registered account enrolled in an owner's Shared Wallet. */
export interface AccessCodeMemberRead {
  display_name: string;
  enrolled_at: string;
  last_used_at: string | null;
  puzzle_count: number;
}

/** Shared Wallet or prepaid access code owned by the signed-in account. */
export interface AccessCodeRead {
  id: string;
  mode: "prepaid" | "shared_wallet";
  label: string | null;
  max_members: number | null;
  allocated_credits: number;
  remaining_credits: number;
  used_credits: number;
  is_active: boolean;
  expires_at: string | null;
  revoked_at: string | null;
  created_at: string;
  member_count: number;
  members: AccessCodeMemberRead[];
}

/** Creation and refresh return the plaintext code only once. */
export interface AccessCodeCreatedRead extends AccessCodeRead {
  code: string;
}


/**
 * A request for a token-price calculation.
 *
 * Exactly one field must be supplied:
 * - tokens: the number of paid tokens requested.
 * - amount_cents: the maximum spending budget in cents.
 *
 * The backend calculates the final price and any bonus tokens.
 */
export interface TokenQuoteRequest {
  tokens?: number;
  amount_cents?: number;
}

/**
 * Complete price calculation returned by the backend.
 *
 * Monetary amounts are expressed in cents. The frontend displays
 * them as rand, but must not independently calculate the purchase.
 */
export interface TokenQuoteRead {
  tokens: number;
  bonus_tokens: number;
  total_tokens: number;
  puzzles: number;
  currency: string;
  base_price_cents: number;
  bonus_percent: number;
  discount_percent: number;
  discount_cents: number;
  total_price_cents: number;
  savings_cents: number;
  price_per_token_cents: number;
  price_per_puzzle_cents: number;
}

/**
 * Instructions for submitting a purchase to PayFast.
 *
 * The fields are signed by the backend. The frontend must submit
 * them unchanged in an HTML POST form.
 */
export interface CheckoutResponse {
  purchase_id: string;
  checkout_url: string;
  fields: Record<string, string>;
}

/**
 * Payment status belonging to the authenticated player.
 *
 * A browser return from PayFast is not proof of payment. The
 * backend status endpoint is the source of truth.
 */
export interface PurchaseStatusRead {
  purchase_id: string;
  status: string;
  tokens: number;
  amount_cents: number;
  currency: string;
  created_at: string;
  paid_at: string | null;
}

/**
 * Base URL for the deployed or local WordQuest API.
 */
const API_BASE = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000"
).replace(/\/$/, "");

/**
 * Browser storage key for the server-issued device credential.
 *
 * The backend stores only a SHA-256 hash of this credential.
 * The raw credential must be retained by the browser so it can
 * authenticate subsequent requests.
 */
const DEVICE_TOKEN_STORAGE_KEY = "wordquest_device_token";

/**
 * Reads the saved device credential.
 *
 * Returns null if the application is not running in a browser
 * or if the device has not yet been registered.
 */
function getStoredDeviceToken(): string | null {
  if (typeof window === "undefined") return null;

  return window.localStorage.getItem(DEVICE_TOKEN_STORAGE_KEY);
}

/**
 * Saves a newly issued device credential.
 */
function saveDeviceToken(token: string): void {
  if (typeof window === "undefined") {
    throw new Error("Device registration requires a browser.");
  }

  window.localStorage.setItem(DEVICE_TOKEN_STORAGE_KEY, token);
}

/**
 * Creates a unique idempotency key for a new puzzle-start action.
 *
 * crypto.randomUUID() is preferred. The fallback uses browser
 * cryptographic randomness rather than Math.random().
 */
function createIdempotencyKey(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }

  if (
    typeof crypto !== "undefined" &&
    typeof crypto.getRandomValues === "function"
  ) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);

    return Array.from(bytes)
      .map((value) => value.toString(16).padStart(2, "0"))
      .join("");
  }

  throw new Error(
    "Secure request identification is not supported by this browser.",
  );
}

/**
 * Sends an HTTP request to the WordQuest backend.
 *
 * Responsibilities:
 * - Adds JSON headers.
 * - Attaches the saved device credential when available.
 * - Parses JSON responses.
 * - Extracts useful FastAPI error messages.
 * - Reports network connectivity errors.
 *
 * A caller may override or add headers through RequestInit.
 */
async function request<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  let response: Response;

  const headers = new Headers(init?.headers);

  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  // Attach the device credential to authenticated device requests.
  const deviceToken = getStoredDeviceToken();

  if (deviceToken && !headers.has("X-Device-Token")) {
    headers.set("X-Device-Token", deviceToken);
  }

  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers,
    });
  } catch {
    throw new Error(
      `Cannot reach the WordQuest API at ${API_BASE}. Check your internet connection and backend URL.`,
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
 * Registers a new guest device or recovers an existing device.
 *
 * First visit:
 * - Calls POST /players/guest without a device token.
 * - Receives a new server-issued credential.
 * - Stores the credential in browser local storage.
 *
 * Returning visit:
 * - Sends the saved credential to POST /players/guest.
 * - Backend recovers the existing device and its free-play usage.
 *
 * If the saved credential is rejected, it is removed. The function
 * does not silently create a replacement device, because doing so
 * could reset the free-play allowance.
 */
export async function registerGuestDevice(): Promise<GuestSession> {
  const existingToken = getStoredDeviceToken();

  const headers = new Headers();

  if (existingToken) {
    headers.set("X-Device-Token", existingToken);
  }

  const session = await request<GuestSession>(
    "/api/v1/players/guest",
    {
      method: "POST",
      headers,
      body: JSON.stringify({}),
    },
  );

  if (session.device_token) {
    saveDeviceToken(session.device_token);
  } else if (!existingToken) {
    throw new Error(
      "The backend did not return a device credential. Please try again.",
    );
  }

  return session;
}

/**
 * Retrieves the current device's free-play status.
 *
 * Requires a previously registered device credential.
 */
export async function getDeviceStatus(): Promise<DeviceStatus> {
  if (!getStoredDeviceToken()) {
    throw new Error(
      "This device has not been registered. Please register as a guest first.",
    );
  }

  return request<DeviceStatus>("/api/v1/players/device");
}

/**
 * Retrieves the signed-in player's authoritative token wallet.
 *
 * Firebase authenticates the account. The shared request helper
 * also attaches the registered device credential when available.
 *
 * This function only reads the wallet; it never deducts or adds tokens.
 */
export async function getWallet(
  firebaseIdToken: string,
): Promise<WalletRead> {
  if (!firebaseIdToken) {
    throw new Error("Sign in to view your token wallet.");
  }

  return request<WalletRead>("/api/v1/wallet", {
    method: "GET",
    headers: {
      Authorization: `Bearer ${firebaseIdToken}`,
    },
  });
}


/**
 * Requests an authoritative token quote from WordQuest.
 *
 * Supply either a token quantity or a rand budget, not both.
 * The backend determines the price, bonus and puzzle equivalent.
 */
export async function getTokenQuote(
  firebaseIdToken: string,
  payload: TokenQuoteRequest,
): Promise<TokenQuoteRead> {
  if (!firebaseIdToken) {
    throw new Error("Sign in before requesting a token quote.");
  }

  return request<TokenQuoteRead>("/api/v1/wallet/quote", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${firebaseIdToken}`,
    },
    body: JSON.stringify(payload),
  });
}

/**
 * Creates a pending purchase and returns the signed PayFast fields.
 *
 * The backend saves the purchase before returning checkout details.
 * The browser must submit the returned fields unchanged using POST.
 */
export async function createTokenPurchase(
  firebaseIdToken: string,
  payload: TokenQuoteRequest,
): Promise<CheckoutResponse> {
  if (!firebaseIdToken) {
    throw new Error("Sign in before purchasing tokens.");
  }

  return request<CheckoutResponse>("/api/v1/payments/purchases", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${firebaseIdToken}`,
    },
    body: JSON.stringify(payload),
  });
}

/**
 * Retrieves the status of a purchase owned by the signed-in player.
 *
 * A successful browser redirect is not enough to mark a purchase
 * as paid. Always use this endpoint to confirm payment status.
 */
export async function getPurchaseStatus(
  firebaseIdToken: string,
  purchaseId: string,
): Promise<PurchaseStatusRead> {
  if (!firebaseIdToken) {
    throw new Error("Sign in to check your purchase status.");
  }

  if (!purchaseId.trim()) {
    throw new Error("A purchase reference is required.");
  }

  return request<PurchaseStatusRead>(
    `/api/v1/payments/purchases/${encodeURIComponent(purchaseId)}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${firebaseIdToken}`,
      },
    },
  );
}

/**
 * Links the existing guest device to the currently authenticated
 * Firebase account.
 *
 * The Firebase ID token proves the player's identity.
 * The existing X-Device-Token identifies the guest device.
 *
 * IMPORTANT:
 * - We do not create a new device here.
 * - We do not replace the saved device token.
 * - The backend can therefore preserve the device's free-play history.
 */
export async function linkGuestDevice(
  firebaseIdToken: string,
): Promise<unknown> {
  const deviceToken = getStoredDeviceToken();

  if (!deviceToken) {
    throw new Error(
      "This device has no registered guest session. Please refresh and try again.",
    );
  }

  if (!firebaseIdToken) {
    throw new Error(
      "Firebase authentication is required to link this device.",
    );
  }

  return request<unknown>("/api/v1/players/link", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${firebaseIdToken}`,
      "X-Device-Token": deviceToken,
    },
  });
}

/**
 * Activates an access code on this device.
 *
 * The backend validates the code and creates or updates the
 * device's access grant. The device token is attached automatically
 * by the shared request() function.
 *
 * The frontend must only call this after Firebase sign-in and
 * successful guest-device linking.
 */
export async function activateAccessCode(
  code: string,
  firebaseIdToken: string,
): Promise<unknown> {
  const deviceToken = getStoredDeviceToken();

  if (!deviceToken) {
    throw new Error(
      "Register this device before activating an access code.",
    );
  }

  const normalisedCode = code.trim();

  if (!/^\d{6}$/.test(normalisedCode)) {
    throw new Error("Please enter a valid 6-digit access code.");
  }

  if (!firebaseIdToken.trim()) {
    throw new Error(
      "Firebase authentication is required to activate an access code.",
    );
  }

  return request<unknown>("/api/v1/access-codes/activate", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${firebaseIdToken}`,
    },
    body: JSON.stringify({
      code: normalisedCode,
    }),
  });
}

/**
 * Creates a single-use token voucher.
 *
 * Creating a voucher does not debit or reserve the owner's wallet.
 * Tokens transfer only when another account successfully redeems it.
 */
export async function createTokenVoucher(
  firebaseIdToken: string,
  payload: {
    tokens: number;
    label?: string;
    expires_at?: string | null;
  },
): Promise<VoucherCreatedRead> {
  if (!firebaseIdToken) {
    throw new Error("Sign in before creating a token voucher.");
  }

  if (
    !Number.isInteger(payload.tokens) ||
    payload.tokens < 1 ||
    payload.tokens > 100000
  ) {
    throw new Error("Enter a whole number of tokens between 1 and 100,000.");
  }

  return request<VoucherCreatedRead>("/api/v1/access-codes/vouchers", {
    method: "POST",
    headers: { Authorization: `Bearer ${firebaseIdToken}` },
    body: JSON.stringify(payload),
  });
}

/** Lists token vouchers created by the signed-in account. */
export async function getTokenVouchers(
  firebaseIdToken: string,
): Promise<VoucherRead[]> {
  if (!firebaseIdToken) {
    throw new Error("Sign in to view your token vouchers.");
  }

  return request<VoucherRead[]>("/api/v1/access-codes/vouchers", {
    method: "GET",
    headers: { Authorization: `Bearer ${firebaseIdToken}` },
  });
}

/** Redeems a voucher into the signed-in account's wallet. */
export async function redeemTokenVoucher(
  firebaseIdToken: string,
  code: string,
): Promise<VoucherRedeemRead> {
  if (!firebaseIdToken) {
    throw new Error("Sign in before redeeming a token voucher.");
  }

  const normalisedCode = code.trim();

  if (!/^\d{6}$/.test(normalisedCode)) {
    throw new Error("Please enter a valid 6-digit voucher code.");
  }

  return request<VoucherRedeemRead>(
    "/api/v1/access-codes/vouchers/redeem",
    {
      method: "POST",
      headers: { Authorization: `Bearer ${firebaseIdToken}` },
      body: JSON.stringify({ code: normalisedCode }),
    },
  );
}

/** Revokes an unused voucher owned by the signed-in account. */
export async function revokeTokenVoucher(
  firebaseIdToken: string,
  voucherId: string,
): Promise<AccessCodeActionRead> {
  if (!firebaseIdToken) {
    throw new Error("Sign in to manage your token vouchers.");
  }

  if (!voucherId.trim()) {
    throw new Error("A voucher reference is required.");
  }

  return request<AccessCodeActionRead>(
    `/api/v1/access-codes/${encodeURIComponent(voucherId)}/revoke`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${firebaseIdToken}` },
    },
  );
}

/**
 * Creates a Shared Wallet access code.
 *
 * The wallet is not charged when the code is created. Puzzle usage
 * by enrolled members is charged to the owner's wallet by the backend.
 */
export async function createSharedWallet(
  firebaseIdToken: string,
  payload: {
    label?: string;
    max_members?: number | null;
    expires_at?: string | null;
  },
): Promise<AccessCodeCreatedRead> {
  if (!firebaseIdToken) {
    throw new Error("Sign in before creating a Shared Wallet.");
  }

  if (
    payload.max_members != null &&
    (!Number.isInteger(payload.max_members) ||
      payload.max_members < 1 ||
      payload.max_members > 100000)
  ) {
    throw new Error("The member limit must be a whole number from 1 to 100,000.");
  }

  return request<AccessCodeCreatedRead>("/api/v1/access-codes", {
    method: "POST",
    headers: { Authorization: `Bearer ${firebaseIdToken}` },
    body: JSON.stringify({
      mode: "shared_wallet",
      ...payload,
    }),
  });
}

/** Lists prepaid and Shared Wallet access codes owned by this account. */
export async function getOwnedAccessCodes(
  firebaseIdToken: string,
): Promise<AccessCodeRead[]> {
  if (!firebaseIdToken) {
    throw new Error("Sign in to view your access codes.");
  }

  return request<AccessCodeRead[]>("/api/v1/access-codes", {
    method: "GET",
    headers: { Authorization: `Bearer ${firebaseIdToken}` },
  });
}

/**
 * Reissues an owned access code.
 *
 * The backend preserves the original settings but starts a fresh
 * enrolment period. The new plaintext code is returned only once.
 */
export async function refreshAccessCode(
  firebaseIdToken: string,
  accessCodeId: string,
): Promise<AccessCodeCreatedRead> {
  if (!firebaseIdToken) {
    throw new Error("Sign in to refresh an access code.");
  }

  if (!accessCodeId.trim()) {
    throw new Error("An access-code reference is required.");
  }

  return request<AccessCodeCreatedRead>(
    `/api/v1/access-codes/${encodeURIComponent(accessCodeId)}/refresh`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${firebaseIdToken}` },
    },
  );
}

/** Revokes an owned access code. */
export async function revokeAccessCode(
  firebaseIdToken: string,
  accessCodeId: string,
): Promise<AccessCodeActionRead> {
  if (!firebaseIdToken) {
    throw new Error("Sign in to revoke an access code.");
  }

  if (!accessCodeId.trim()) {
    throw new Error("An access-code reference is required.");
  }

  return request<AccessCodeActionRead>(
    `/api/v1/access-codes/${encodeURIComponent(accessCodeId)}/revoke`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${firebaseIdToken}` },
    },
  );
}

/**
 * Converts the category response into the frontend Category format.
 *
 * Supports a direct array or common paginated response formats.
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
    .filter((item) => item.id !== "undefined");
}

/** Retrieves all active categories available to the game. */
export async function getCategories(): Promise<Category[]> {
  const payload = await request<unknown>("/api/v1/categories");
  return normaliseCategories(payload);
}

/**
 * Retrieves approved vocabulary entries for a category.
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
 * Requests a metered dynamically generated puzzle.
 *
 * A device must be registered before puzzle generation.
 *
 * Each genuinely new puzzle start receives a new idempotency key.
 * If the caller retries the same operation, it should pass the
 * original key through the optional idempotencyKey argument.
 *
 * The backend decides whether the play is free or requires tokens.
 * The frontend never deducts or modifies the wallet itself.
 */
export async function generatePuzzle(
  categoryId: number | string,
  difficulty: Difficulty,
  idempotencyKey: string = createIdempotencyKey(),
  firebaseIdToken?: string,
): Promise<Puzzle> {
  // Register only when this browser has no saved device credential.
  // An existing credential may already be linked to a Firebase account.
  // Re-registering it as a guest is unnecessary and could interfere
  // with the account-linking flow.
  if (!getStoredDeviceToken()) {
    await registerGuestDevice();
  }

  const deviceToken = getStoredDeviceToken();

  if (!deviceToken) {
    throw new Error(
      "Your guest device is not registered. Please refresh and try again.",
    );
  }

  // Device identity tracks free plays; Firebase identity authorizes
  // wallet-funded plays after the device has been linked to the account.
  const headers: Record<string, string> = {
    "X-Device-Token": deviceToken,
    "Idempotency-Key": idempotencyKey,
  };

  if (firebaseIdToken) {
    headers.Authorization = `Bearer ${firebaseIdToken}`;
  }

  return request<Puzzle>("/api/v1/puzzles/generate", {
    method: "POST",
    headers,
    body: JSON.stringify({
      category_id: categoryId,
      difficulty,
    }),
  });
}

/**
 * Sends the player's selected grid coordinates to the backend.
 *
 * Word validation does not consume a puzzle play or token.
 */
/**
 * Retrieves the unfinished puzzle belonging to this browser device.
 *
 * Returns null when there is no unfinished puzzle.
 *
 * This is a read-only request: it does not generate a puzzle or
 * deduct free plays, tokens, wallet credits or access-code credits.
 */
export async function getActivePuzzleProgress(): Promise<PuzzleProgress | null> {
  return request<PuzzleProgress | null>(
    "/api/v1/puzzles/progress/active",
  );
}

/**
 * Retrieves a previously started puzzle's saved progress.
 *
 * The device token is attached automatically by the shared request
 * helper. This request never starts or charges for another puzzle.
 */
export async function getPuzzleProgress(
  puzzleId: number | string,
): Promise<PuzzleProgress> {
  return request<PuzzleProgress>(
    `/api/v1/puzzles/${encodeURIComponent(String(puzzleId))}/progress`,
  );
}

export async function validateSelection(
  puzzleId: number | string,
  start: { row: number; col: number },
  end: { row: number; col: number },
): Promise<ValidationResult> {
  return request<ValidationResult>(
    `/api/v1/puzzles/${encodeURIComponent(String(puzzleId))}/validate`,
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
 */
export async function healthCheck(): Promise<boolean> {
  try {
    await request<unknown>("/health");
    return true;
  } catch {
    return false;
  }
}
