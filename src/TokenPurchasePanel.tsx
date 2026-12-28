import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  ArrowRight,
  Coins,
  LoaderCircle,
  ShieldCheck,
} from "lucide-react";

import {
  createTokenPurchase,
  getTokenQuote,
} from "./api";

import type {
  TokenQuoteRead,
} from "./api";

import type { User } from "firebase/auth";

/* ============================================================
   COMPONENT PROPERTIES
   ============================================================ */

interface TokenPurchasePanelProps {
  /** The currently authenticated Firebase player. */
  user: User | null;

  /** Whether the guest device has been linked to this account. */
  deviceLinked: boolean | null;

  /** Opens the existing sign-in and device-linking modal. */
  onSignIn: () => void;
}

type PurchaseMode = "tokens" | "budget";

/**
 * A pending purchase reference is retained across the PayFast
 * redirect. The reference is not proof of payment; the backend
 * must still confirm the final status.
 */
const PENDING_PURCHASE_KEY = "wordquest_pending_purchase";

/* ============================================================
   MONEY FORMATTING
   ============================================================ */

/**
 * Converts integer cents to a user-friendly rand amount.
 *
 * The backend returns all monetary values in cents to avoid
 * floating-point errors in purchase calculations.
 */
function formatRand(cents: number, currency = "ZAR"): string {
  return new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

/**
 * Converts a rand input string into integer cents.
 *
 * Examples:
 * "20"    -> 2000
 * "20.5"  -> 2050
 * "20.50" -> 2050
 *
 * Invalid values return null instead of creating an inaccurate
 * floating-point amount.
 */
function randToCents(value: string): number | null {
  const normalized = value.trim();

  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }

  const [whole, decimal = ""] = normalized.split(".");
  const cents = Number(whole) * 100 + Number(decimal.padEnd(2, "0"));

  if (!Number.isSafeInteger(cents)) {
    return null;
  }

  return cents;
}

/* ============================================================
   TOKEN PURCHASE PANEL
   ============================================================ */

export default function TokenPurchasePanel({
  user,
  deviceLinked,
  onSignIn,
}: TokenPurchasePanelProps) {
  const [mode, setMode] = useState<PurchaseMode>("tokens");

  // Keep form values as strings so partially entered values are safe.
  const [tokenInput, setTokenInput] = useState("50");
  const [budgetInput, setBudgetInput] = useState("25.00");

  const [quote, setQuote] = useState<TokenQuoteRead | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState("");

  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");

  // Prevent an old quote response from replacing a newer selection.
  const quoteRequestRef = useRef(0);

  /* ----------------------------------------------------------
     REQUEST AN AUTHORITATIVE QUOTE
     ---------------------------------------------------------- */

  useEffect(() => {
    if (!user || deviceLinked !== true) {
      setQuote(null);
      setQuoteError("");
      setQuoteLoading(false);
      return;
    }

    let cancelled = false;
    const requestNumber = ++quoteRequestRef.current;

    setQuote(null);
    setQuoteError("");

    // Wait briefly after typing so we do not send a request for
    // every individual keystroke.
    const timeout = window.setTimeout(async () => {
      let payload: { tokens?: number; amount_cents?: number };

      if (mode === "tokens") {
        const tokens = Number(tokenInput);

        if (
          !Number.isInteger(tokens) ||
          tokens < 1 ||
          tokens > 10000
        ) {
          setQuoteError("Enter a whole number of tokens between 1 and 10,000.");
          setQuoteLoading(false);
          return;
        }

        payload = { tokens };
      } else {
        const amountCents = randToCents(budgetInput);

        if (amountCents === null || amountCents < 1) {
          setQuoteError("Enter a valid rand amount with no more than two decimal places.");
          setQuoteLoading(false);
          return;
        }

        payload = { amount_cents: amountCents };
      }

      setQuoteLoading(true);

      try {
        const firebaseIdToken = await user.getIdToken();
        const result = await getTokenQuote(firebaseIdToken, payload);

        if (
          !cancelled &&
          requestNumber === quoteRequestRef.current
        ) {
          setQuote(result);
        }
      } catch (err) {
        if (
          !cancelled &&
          requestNumber === quoteRequestRef.current
        ) {
          setQuoteError(
            err instanceof Error
              ? err.message
              : "Could not calculate your token quote.",
          );
        }
      } finally {
        if (
          !cancelled &&
          requestNumber === quoteRequestRef.current
        ) {
          setQuoteLoading(false);
        }
      }
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [user, deviceLinked, mode, tokenInput, budgetInput]);

  /* ----------------------------------------------------------
     START PAYFAST CHECKOUT
     ---------------------------------------------------------- */

  /**
   * Creates the purchase on the backend and submits the returned
   * signed fields to PayFast using an HTML POST form.
   *
   * The frontend never changes the amount or signature.
   */
  const startCheckout = async () => {
    if (!user || deviceLinked !== true || !quote) {
      return;
    }

    setCheckoutLoading(true);
    setCheckoutError("");

    try {
      const firebaseIdToken = await user.getIdToken();

      // Recreate the request from the current selection. The backend
      // recalculates the final amount and bonus before saving the order.
      const payload =
        mode === "tokens"
          ? { tokens: Number(tokenInput) }
          : { amount_cents: randToCents(budgetInput)! };

      const checkout = await createTokenPurchase(
        firebaseIdToken,
        payload,
      );

      // Retain the reference before leaving WordQuest.
      window.localStorage.setItem(
        PENDING_PURCHASE_KEY,
        checkout.purchase_id,
      );

      // PayFast expects a POST containing every signed field returned
      // by the backend. Do not replace this with a normal URL redirect.
      const form = document.createElement("form");
      form.method = "POST";
      form.action = checkout.checkout_url;
      form.style.display = "none";

      Object.entries(checkout.fields).forEach(([name, value]) => {
        const input = document.createElement("input");
        input.type = "hidden";
        input.name = name;
        input.value = value;
        form.appendChild(input);
      });

      document.body.appendChild(form);
      form.submit();
    } catch (err) {
      setCheckoutError(
        err instanceof Error
          ? err.message
          : "Could not start PayFast checkout. Please try again.",
      );

      setCheckoutLoading(false);
    }
  };

  /* ----------------------------------------------------------
     SIGN-IN / DEVICE-LINKING PROMPT
     ---------------------------------------------------------- */

  if (!user || deviceLinked !== true) {
    return (
      <section className="token-purchase-panel">
        <div className="token-purchase-heading">
          <span className="token-purchase-icon">
            <Coins size={22} />
          </span>

          <div>
            <h3>Buy puzzle tokens</h3>
            <p>Get more puzzle plays whenever you need them.</p>
          </div>
        </div>

        <p className="token-purchase-note">
          Sign in and connect this device to your WordQuest account
          before purchasing tokens.
        </p>

        <button
          className="token-purchase-primary"
          type="button"
          onClick={onSignIn}
        >
          Sign in or connect device
          <ArrowRight size={17} />
        </button>
      </section>
    );
  }

  /* ----------------------------------------------------------
     PURCHASE FORM
     ---------------------------------------------------------- */

  return (
    <section className="token-purchase-panel">
      <div className="token-purchase-heading">
        <span className="token-purchase-icon">
          <Coins size={22} />
        </span>

        <div>
          <h3>Buy puzzle tokens</h3>
          <p>Choose how many tokens you want or how much you want to spend.</p>
        </div>
      </div>

      <div className="token-purchase-mode" role="group" aria-label="Purchase method">
        <button
          type="button"
          className={mode === "tokens" ? "active" : ""}
          onClick={() => setMode("tokens")}
          disabled={checkoutLoading}
        >
          Choose tokens
        </button>

        <button
          type="button"
          className={mode === "budget" ? "active" : ""}
          onClick={() => setMode("budget")}
          disabled={checkoutLoading}
        >
          Choose rand amount
        </button>
      </div>

      {mode === "tokens" ? (
        <label className="token-purchase-field">
          <span>Number of paid tokens</span>

          <input
            type="number"
            min="1"
            max="10000"
            step="1"
            value={tokenInput}
            onChange={(event) => setTokenInput(event.target.value)}
            disabled={checkoutLoading}
          />

          <small>Enter between 1 and 10,000 tokens.</small>
        </label>
      ) : (
        <label className="token-purchase-field">
          <span>Your spending budget (ZAR)</span>

          <div className="token-purchase-money-input">
            <span>R</span>
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={budgetInput}
              onChange={(event) => setBudgetInput(event.target.value)}
              disabled={checkoutLoading}
            />
          </div>

          <small>
            WordQuest calculates the maximum whole-token quantity
            within your budget.
          </small>
        </label>
      )}

      {quoteLoading && (
        <div className="token-purchase-loading" role="status">
          <LoaderCircle size={17} className="spin" />
          Calculating your quote…
        </div>
      )}

      {quoteError && (
        <div className="token-purchase-error" role="alert">
          {quoteError}
        </div>
      )}

      {quote && !quoteLoading && !quoteError && (
        <div className="token-quote">
          <h4>Your purchase summary</h4>

          <div className="token-quote-row">
            <span>Paid tokens</span>
            <strong>{quote.tokens}</strong>
          </div>

          <div className="token-quote-row">
            <span>Bonus tokens</span>
            <strong className="token-bonus">
              +{quote.bonus_tokens}
              {quote.bonus_percent > 0
                ? ` (${quote.bonus_percent}% bonus)`
                : ""}
            </strong>
          </div>

          <div className="token-quote-row token-quote-total">
            <span>Total tokens</span>
            <strong>{quote.total_tokens}</strong>
          </div>

          <div className="token-quote-row">
            <span>Available puzzle plays</span>
            <strong>{quote.puzzles}</strong>
          </div>

          <div className="token-quote-row token-quote-price">
            <span>Total to pay</span>
            <strong>
              {formatRand(quote.total_price_cents, quote.currency)}
            </strong>
          </div>

          {mode === "budget" &&
            quote.total_price_cents <
            (randToCents(budgetInput) ?? 0) && (
              <p className="token-purchase-note">
                Your checkout total is below your budget. You will
                only be charged for the tokens shown above.
              </p>
            )}
        </div>
      )}

      {checkoutError && (
        <div className="token-purchase-error" role="alert">
          {checkoutError}
        </div>
      )}

      <button
        className="token-purchase-primary"
        type="button"
        onClick={() => void startCheckout()}
        disabled={
          !quote ||
          quoteLoading ||
          Boolean(quoteError) ||
          checkoutLoading
        }
      >
        {checkoutLoading ? (
          <>
            <LoaderCircle size={17} className="spin" />
            Preparing secure checkout…
          </>
        ) : (
          <>
            Continue to PayFast
            <ArrowRight size={17} />
          </>
        )}
      </button>

      <div className="token-purchase-security">
        <ShieldCheck size={16} />
        <span>
          Secure payment. Tokens are added only after WordQuest
          confirms your payment.
        </span>
      </div>
    </section>
  );
}
