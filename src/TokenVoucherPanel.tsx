import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  Check,
  Copy,
  Gift,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
  Ticket,
} from "lucide-react";
import type { User } from "firebase/auth";

import {
  createTokenVoucher,
  getTokenVouchers,
  redeemTokenVoucher,
  revokeTokenVoucher,
} from "./api";

import type {
  VoucherCreatedRead,
  VoucherRead,
  VoucherRedeemRead,
} from "./api";

interface TokenVoucherPanelProps {
  user: User | null;
  onSignIn: () => void;
  onWalletRefresh: () => Promise<void>;
}

function formatDate(value: string | null): string {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString();
}

function statusLabel(status: VoucherRead["status"]): string {
  switch (status) {
    case "active":
      return "Available";
    case "redeemed":
      return "Redeemed";
    case "revoked":
      return "Revoked";
    case "expired":
      return "Expired";
    default:
      return status;
  }
}

export default function TokenVoucherPanel({
  user,
  onSignIn,
  onWalletRefresh,
}: TokenVoucherPanelProps) {
  const [tokens, setTokens] = useState("10");
  const [label, setLabel] = useState("");

  const [redeemCode, setRedeemCode] = useState("");

  const [vouchers, setVouchers] = useState<VoucherRead[]>([]);
  const [newVoucher, setNewVoucher] =
    useState<VoucherCreatedRead | null>(null);

  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [redeeming, setRedeeming] = useState(false);
  const [busyVoucherId, setBusyVoucherId] = useState<string | null>(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [copied, setCopied] = useState(false);

  const loadVouchers = useCallback(async () => {
    if (!user) {
      setVouchers([]);
      setLoading(false);
      return;
    }

    // Capture the account that started this request. Check it again before
    // applying results because the signed-in account may change while the
    // Firebase token or backend response is being retrieved.
    const requestedUserId = user.uid;

    setLoading(true);
    setError("");

    try {
      const firebaseIdToken = await user.getIdToken();

      if (activeUserIdRef.current !== requestedUserId) return;

      const result = await getTokenVouchers(firebaseIdToken);

      if (activeUserIdRef.current !== requestedUserId) return;

      setVouchers(result);
    } catch (err) {
      if (activeUserIdRef.current !== requestedUserId) return;

      setError(
        err instanceof Error
          ? err.message
          : "Could not load your token vouchers."
      );
    } finally {
      // An old request must not change the loading state of a newer account.
      if (activeUserIdRef.current === requestedUserId) {
        setLoading(false);
      }
    }
  }, [user]);

  // Keep the currently rendered account ID available to asynchronous
  // requests. A request belonging to an earlier account must never update
  // the voucher history after the user signs out or switches accounts.
  const activeUserIdRef = useRef(user?.uid);
  activeUserIdRef.current = user?.uid;

  // Clear account-specific information before starting the next account's
  // history request. This prevents the previous account's data from showing.
  useEffect(() => {
    setVouchers([]);
    setNewVoucher(null);
    setRedeemCode("");
    setCopied(false);
    setError("");
    setSuccess("");
    setLoading(false);
    setCreating(false);
    setRedeeming(false);
    setBusyVoucherId(null);
  }, [user?.uid]);

  useEffect(() => {
    void loadVouchers();
  }, [loadVouchers]);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!user) {
      onSignIn();
      return;
    }

    const requestedUserId = user.uid;
    const tokenAmount = Number(tokens);

    if (
      !Number.isInteger(tokenAmount) ||
      tokenAmount < 1 ||
      tokenAmount > 100000
    ) {
      setError("Enter a whole number of tokens between 1 and 100,000.");
      return;
    }

    setCreating(true);
    setError("");
    setSuccess("");
    setNewVoucher(null);
    setCopied(false);

    try {
      const firebaseIdToken = await user.getIdToken();

      if (activeUserIdRef.current !== requestedUserId) return;

      const created = await createTokenVoucher(firebaseIdToken, {
        tokens: tokenAmount,
        label: label.trim() || undefined,
      });

      if (activeUserIdRef.current !== requestedUserId) return;

      setNewVoucher(created);
      setLabel("");
      setSuccess("Your token voucher has been created.");

      await loadVouchers();
    } catch (err) {
      if (activeUserIdRef.current !== requestedUserId) return;

      setError(
        err instanceof Error
          ? err.message
          : "Could not create the token voucher."
      );
    } finally {
      if (activeUserIdRef.current === requestedUserId) {
        setCreating(false);
      }
    }
  }

  async function handleCopyCode() {
    if (!newVoucher?.code) return;

    try {
      await navigator.clipboard.writeText(newVoucher.code);
      setCopied(true);
      setSuccess("Voucher code copied. You can now share it.");
    } catch {
      setError(
        "Your browser could not copy the code automatically. Select and copy it manually."
      );
    }
  }

  async function handleRedeem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const code = redeemCode.replace(/\D/g, "").slice(0, 6);

    if (!/^\d{6}$/.test(code)) {
      setError("Enter the six-digit voucher code.");
      return;
    }

    if (!user) {
      onSignIn();
      return;
    }

    const requestedUserId = user.uid;

    setRedeeming(true);
    setError("");
    setSuccess("");

    try {
      const firebaseIdToken = await user.getIdToken();

      if (activeUserIdRef.current !== requestedUserId) return;

      const result: VoucherRedeemRead = await redeemTokenVoucher(
        firebaseIdToken,
        code
      );

      if (activeUserIdRef.current !== requestedUserId) return;

      setRedeemCode("");
      setSuccess(
        `${result.tokens_transferred} tokens have been added to your wallet.`
      );

      await loadVouchers();

      if (activeUserIdRef.current !== requestedUserId) return;

      try {
        await onWalletRefresh();
      } catch {
        if (activeUserIdRef.current !== requestedUserId) return;

        setError(
          "Your voucher was redeemed successfully, but the wallet display could not refresh. Please refresh your account."
        );
      }
    } catch (err) {
      if (activeUserIdRef.current !== requestedUserId) return;

      setError(
        err instanceof Error
          ? err.message
          : "Could not redeem this voucher."
      );
    } finally {
      if (activeUserIdRef.current === requestedUserId) {
        setRedeeming(false);
      }
    }
  }

  async function handleRevoke(voucher: VoucherRead) {
    if (!user || voucher.status !== "active") return;

    const requestedUserId = user.uid;

    const confirmed = window.confirm(
      "Revoke this unused voucher? The code will no longer be redeemable."
    );

    if (!confirmed || activeUserIdRef.current !== requestedUserId) return;

    setBusyVoucherId(voucher.id);
    setError("");
    setSuccess("");

    try {
      const firebaseIdToken = await user.getIdToken();

      if (activeUserIdRef.current !== requestedUserId) return;

      await revokeTokenVoucher(firebaseIdToken, voucher.id);

      if (activeUserIdRef.current !== requestedUserId) return;

      setSuccess("The unused voucher has been revoked.");
      await loadVouchers();
    } catch (err) {
      if (activeUserIdRef.current !== requestedUserId) return;

      setError(
        err instanceof Error
          ? err.message
          : "Could not revoke this voucher."
      );
    } finally {
      if (activeUserIdRef.current === requestedUserId) {
        setBusyVoucherId(null);
      }
    }
  }


  if (!user) {
    return (
      <section className="token-voucher-panel">
        <div className="token-voucher-heading">
          <div className="token-voucher-heading-icon">
            <Gift size={21} />
          </div>
          <div>
            <h3>Token vouchers</h3>
            <p>Create vouchers to share puzzle tokens with other players.</p>
          </div>
        </div>

        <p className="token-voucher-gate-message">
          Sign in to your account to create, manage, or redeem token
          vouchers.
        </p>

        <button
          type="button"
          className="token-purchase-primary"
          onClick={onSignIn}
        >
          Sign in
        </button>
      </section>
    );
  }

  return (
    <section className="token-voucher-panel">
      <div className="token-voucher-heading">
        <div className="token-voucher-heading-icon">
          <Gift size={21} />
        </div>

        <div>
          <h3>Token vouchers</h3>
          <p>
            Give another player tokens, or redeem a voucher someone shared
            with you.
          </p>
        </div>
      </div>

      {error && (
        <div className="token-voucher-message token-voucher-error" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div
          className="token-voucher-message token-voucher-success"
          role="status"
        >
          {success}
        </div>
      )}

      {/* ----------------------------------------------------
          CREATE VOUCHER
          Creating a voucher does not deduct tokens immediately.
          The owner's wallet is debited only when it is redeemed.
         ---------------------------------------------------- */}
      <div className="token-voucher-section">
        <h4>
          <Ticket size={17} />
          Create a token voucher
        </h4>

        <p className="token-voucher-description">
          Choose how many tokens the recipient will receive. The tokens are
          transferred from your wallet only when the voucher is redeemed.
        </p>

        <form onSubmit={handleCreate} className="token-voucher-form">
          <label className="token-voucher-label" htmlFor="voucher-token-amount">
            Number of tokens
          </label>

          <input
            id="voucher-token-amount"
            className="token-purchase-field"
            type="number"
            min="1"
            max="100000"
            step="1"
            value={tokens}
            onChange={(event) => setTokens(event.target.value)}
            required
          />

          <label className="token-voucher-label" htmlFor="voucher-label">
            Optional description
          </label>

          <input
            id="voucher-label"
            className="token-purchase-field"
            type="text"
            maxLength={80}
            placeholder="For example: Gift for Sam"
            value={label}
            onChange={(event) => setLabel(event.target.value)}
          />

          <button
            type="submit"
            className="token-purchase-primary"
            disabled={creating}
          >
            {creating ? (
              <>
                <LoaderCircle size={17} className="token-voucher-spin" />
                Creating voucher...
              </>
            ) : (
              <>
                <Gift size={17} />
                Generate voucher
              </>
            )}
          </button>
        </form>

        {newVoucher && (
          <div className="token-voucher-created">
            <div className="token-voucher-created-heading">
              <Check size={19} />
              Voucher created
            </div>

            <p>
              Share this six-digit code with the person receiving the tokens.
              It is shown here because this is the creation response.
            </p>

            <div className="token-voucher-code-row">
              <strong className="token-voucher-code">
                {newVoucher.code}
              </strong>

              <button
                type="button"
                className="token-voucher-copy-button"
                onClick={handleCopyCode}
                aria-label="Copy voucher code"
              >
                {copied ? <Check size={17} /> : <Copy size={17} />}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>

            <small>
              Voucher value: {newVoucher.voucher_tokens} tokens
            </small>
          </div>
        )}
      </div>

      {/* ----------------------------------------------------
          REDEEM VOUCHER
          This uses the signed-in account, not device activation.
         ---------------------------------------------------- */}
      <div className="token-voucher-section">
        <h4>
          <ShieldCheck size={17} />
          Redeem a voucher
        </h4>

        <p className="token-voucher-description">
          Enter the six-digit code someone shared with you. Successful
          redemption adds the tokens to your account wallet.
        </p>

        <form onSubmit={handleRedeem} className="token-voucher-form">
          <label className="token-voucher-label" htmlFor="voucher-redeem-code">
            Six-digit voucher code
          </label>

          <input
            id="voucher-redeem-code"
            className="token-purchase-field token-voucher-code-input"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="000000"
            value={redeemCode}
            onChange={(event) =>
              setRedeemCode(
                event.target.value.replace(/\D/g, "").slice(0, 6)
              )
            }
          />

          <button
            type="submit"
            className="token-purchase-primary"
            disabled={redeeming || redeemCode.length !== 6}
          >
            {redeeming ? (
              <>
                <LoaderCircle size={17} className="token-voucher-spin" />
                Redeeming...
              </>
            ) : (
              "Redeem voucher"
            )}
          </button>
        </form>
      </div>

      {/* ----------------------------------------------------
          VOUCHER HISTORY
          The backend returns status and redeemer display name.
          Previously created plaintext codes are not available here.
         ---------------------------------------------------- */}
      <div className="token-voucher-section">
        <div className="token-voucher-history-heading">
          <div>
            <h4>Your voucher history</h4>
            <p className="token-voucher-description">
              Review vouchers you have created and their current status.
            </p>
          </div>

          <button
            type="button"
            className="token-voucher-refresh"
            onClick={() => void loadVouchers()}
            disabled={loading}
            aria-label="Refresh voucher history"
          >
            {loading ? (
              <LoaderCircle size={17} className="token-voucher-spin" />
            ) : (
              <RefreshCw size={17} />
            )}
          </button>
        </div>

        {loading && vouchers.length === 0 ? (
          <p className="token-voucher-empty">Loading your vouchers...</p>
        ) : vouchers.length === 0 ? (
          <p className="token-voucher-empty">
            You have not created any token vouchers yet.
          </p>
        ) : (
          <div className="token-voucher-list">
            {vouchers.map((voucher) => (
              <article className="token-voucher-item" key={voucher.id}>
                <div className="token-voucher-item-top">
                  <div>
                    <strong>
                      {voucher.label || "Token voucher"}
                    </strong>
                    <span className="token-voucher-item-amount">
                      {voucher.voucher_tokens} tokens
                    </span>
                  </div>

                  <span
                    className={`token-voucher-status token-voucher-status-${voucher.status}`}
                  >
                    {statusLabel(voucher.status)}
                  </span>
                </div>

                <div className="token-voucher-item-details">
                  <span>Created: {formatDate(voucher.created_at)}</span>

                  {voucher.expires_at && (
                    <span>
                      Expires: {formatDate(voucher.expires_at)}
                    </span>
                  )}

                  {voucher.status === "redeemed" && (
                    <>
                      <span>
                        Redeemed by:{" "}
                        {voucher.redeemed_by_display_name || "Another player"}
                      </span>
                      <span>
                        Redeemed: {formatDate(voucher.redeemed_at)}
                      </span>
                    </>
                  )}

                  {voucher.status === "revoked" && voucher.revoked_at && (
                    <span>
                      Revoked: {formatDate(voucher.revoked_at)}
                    </span>
                  )}
                </div>

                {voucher.status === "active" && (
                  <button
                    type="button"
                    className="token-voucher-revoke"
                    disabled={busyVoucherId === voucher.id}
                    onClick={() => void handleRevoke(voucher)}
                  >
                    {busyVoucherId === voucher.id ? (
                      <>
                        <LoaderCircle
                          size={15}
                          className="token-voucher-spin"
                        />
                        Revoking...
                      </>
                    ) : (
                      "Revoke unused voucher"
                    )}
                  </button>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
