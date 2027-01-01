import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

import {
  Check,
  Copy,
  LoaderCircle,
  Plus,
  RefreshCw,
  ShieldCheck,
  Users,
  WalletCards,
  Ban,
} from "lucide-react";

import type { User } from "firebase/auth";

import {
  createSharedWallet,
  getOwnedAccessCodes,
  refreshAccessCode,
  revokeAccessCode,
} from "./api";

import type {
  AccessCodeCreatedRead,
  AccessCodeRead,
} from "./api";

interface SharedWalletPanelProps {
  user: User | null;
  onSignIn: () => void;
}

function formatDate(value: string | null): string {
  if (!value) return "No expiry";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatDateTime(value: string | null): string {
  if (!value) return "Never";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString();
}

function walletStatus(wallet: AccessCodeRead): {
  label: string;
  className: string;
} {
  if (!wallet.is_active) {
    return { label: "Revoked", className: "revoked" };
  }

  if (wallet.expires_at && new Date(wallet.expires_at).getTime() <= Date.now()) {
    return { label: "Expired", className: "expired" };
  }

  return { label: "Active", className: "active" };
}

function localDateInputValue(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export default function SharedWalletPanel({
  user,
  onSignIn,
}: SharedWalletPanelProps) {
  const [wallets, setWallets] = useState<AccessCodeRead[]>([]);
  const [newWallet, setNewWallet] =
    useState<AccessCodeCreatedRead | null>(null);

  const [label, setLabel] = useState("");
  const [maxMembers, setMaxMembers] = useState("");
  const [expiryDate, setExpiryDate] = useState("");

  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [busyWalletId, setBusyWalletId] = useState<string | null>(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [copied, setCopied] = useState(false);

  const activeUserIdRef = useRef(user?.uid);
  activeUserIdRef.current = user?.uid;

  const loadWallets = useCallback(async () => {
    if (!user) {
      setWallets([]);
      setLoading(false);
      return;
    }

    const requestedUserId = user.uid;

    setLoading(true);
    setError("");

    try {
      const firebaseIdToken = await user.getIdToken();

      if (activeUserIdRef.current !== requestedUserId) return;

      const result = await getOwnedAccessCodes(firebaseIdToken);

      if (activeUserIdRef.current !== requestedUserId) return;

      setWallets(result.filter((item) => item.mode === "shared_wallet"));
    } catch (err) {
      if (activeUserIdRef.current !== requestedUserId) return;

      setError(
        err instanceof Error
          ? err.message
          : "Could not load your Shared Wallets.",
      );
    } finally {
      if (activeUserIdRef.current === requestedUserId) {
        setLoading(false);
      }
    }
  }, [user]);

  useEffect(() => {
    setWallets([]);
    setNewWallet(null);
    setLabel("");
    setMaxMembers("");
    setExpiryDate("");
    setCopied(false);
    setError("");
    setSuccess("");
    setLoading(false);
    setCreating(false);
    setBusyWalletId(null);
  }, [user?.uid]);

  useEffect(() => {
    void loadWallets();
  }, [loadWallets]);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!user) {
      onSignIn();
      return;
    }

    const requestedUserId = user.uid;
    setCreating(true);
    setError("");
    setSuccess("");
    setNewWallet(null);
    setCopied(false);

    try {
      const firebaseIdToken = await user.getIdToken();

      if (activeUserIdRef.current !== requestedUserId) return;

      const parsedLimit = maxMembers.trim()
        ? Number(maxMembers)
        : null;

      if (
        parsedLimit !== null &&
        (!Number.isInteger(parsedLimit) ||
          parsedLimit < 1 ||
          parsedLimit > 100000)
      ) {
        throw new Error(
          "Enter a whole-number member limit between 1 and 100,000.",
        );
      }

      // Interpret the selected date in the user's local timezone.
      // Convert local end-of-day to ISO UTC for the timezone-aware API.
      const expiresAt = expiryDate
        ? new Date(`${expiryDate}T23:59:59.000`).toISOString()
        : null;

      const created = await createSharedWallet(firebaseIdToken, {
        label: label.trim() || undefined,
        max_members: parsedLimit,
        expires_at: expiresAt,
      });

      if (activeUserIdRef.current !== requestedUserId) return;

      setNewWallet(created);
      setLabel("");
      setMaxMembers("");
      setExpiryDate("");
      setSuccess("Your Shared Wallet has been created.");

      await loadWallets();
    } catch (err) {
      if (activeUserIdRef.current !== requestedUserId) return;

      setError(
        err instanceof Error
          ? err.message
          : "Could not create your Shared Wallet.",
      );
    } finally {
      if (activeUserIdRef.current === requestedUserId) {
        setCreating(false);
      }
    }
  }

  async function handleCopy(code: string) {
    const requestedUserId = user?.uid;
    if (!requestedUserId) return;

    try {
      await navigator.clipboard.writeText(code);

      // Do not update UI state if the signed-in account changed
      // while the browser clipboard operation was pending.
      if (activeUserIdRef.current !== requestedUserId) return;

      setCopied(true);
      setSuccess("Code copied to clipboard.");
      setError("");
    } catch {
      if (activeUserIdRef.current !== requestedUserId) return;

      setError(
        "Clipboard access was unavailable. Please select and copy the code manually.",
      );
    }
  }

  async function handleRefresh(wallet: AccessCodeRead) {
    if (!user) return;

    const confirmed = window.confirm(
      "Refresh this Shared Wallet code? The old code will stop working. Existing members will need to activate the new code again.",
    );

    if (!confirmed) return;

    const requestedUserId = user.uid;
    setBusyWalletId(wallet.id);
    setError("");
    setSuccess("");
    setNewWallet(null);
    setCopied(false);

    try {
      const firebaseIdToken = await user.getIdToken();

      if (activeUserIdRef.current !== requestedUserId) return;

      const refreshed = await refreshAccessCode(
        firebaseIdToken,
        wallet.id,
      );

      if (activeUserIdRef.current !== requestedUserId) return;

      setNewWallet(refreshed);
      setSuccess("Your Shared Wallet code has been refreshed.");

      await loadWallets();
    } catch (err) {
      if (activeUserIdRef.current !== requestedUserId) return;

      setError(
        err instanceof Error
          ? err.message
          : "Could not refresh this Shared Wallet code.",
      );
    } finally {
      if (activeUserIdRef.current === requestedUserId) {
        setBusyWalletId(null);
      }
    }
  }

  async function handleRevoke(wallet: AccessCodeRead) {
    if (!user) return;

    const confirmed = window.confirm(
      "Revoke this Shared Wallet? Members will no longer be able to use it. This action cannot be undone.",
    );

    if (!confirmed) return;

    const requestedUserId = user.uid;
    setBusyWalletId(wallet.id);
    setError("");
    setSuccess("");

    try {
      const firebaseIdToken = await user.getIdToken();

      if (activeUserIdRef.current !== requestedUserId) return;

      const result = await revokeAccessCode(
        firebaseIdToken,
        wallet.id,
      );

      if (activeUserIdRef.current !== requestedUserId) return;

      // If the one-time code currently displayed belongs to this
      // wallet, clear it because the code has now been revoked.
      setNewWallet((current) =>
        current?.id === wallet.id ? null : current,
      );
      setCopied(false);

      setSuccess(result.message || "Shared Wallet revoked.");
      await loadWallets();
    } catch (err) {
      if (activeUserIdRef.current !== requestedUserId) return;

      setError(
        err instanceof Error
          ? err.message
          : "Could not revoke this Shared Wallet.",
      );
    } finally {
      if (activeUserIdRef.current === requestedUserId) {
        setBusyWalletId(null);
      }
    }
  }

  if (!user) {
    return (
      <section className="shared-wallet-panel">
        <div className="shared-wallet-heading">
          <div className="shared-wallet-heading-icon">
            <WalletCards size={22} />
          </div>
          <div>
            <h3>Shared Wallet</h3>
            <p>Share your puzzle credits with other players.</p>
          </div>
        </div>

        <p className="shared-wallet-gate-message">
          Sign in to create and manage Shared Wallets. You can invite
          other registered WordQuest players to use your wallet.
        </p>

        <button
          className="token-purchase-primary"
          type="button"
          onClick={onSignIn}
        >
          Sign in to manage Shared Wallets
        </button>
      </section>
    );
  }

  return (
    <section className="shared-wallet-panel">
      <div className="shared-wallet-heading">
        <div className="shared-wallet-heading-icon">
          <WalletCards size={22} />
        </div>
        <div>
          <h3>Shared Wallet</h3>
          <p>
            Share your puzzle credits with others. Create a code,
            invite people to activate it, and let them play using
            your wallet.
          </p>
        </div>
      </div>

      <div className="shared-wallet-information">
        <ShieldCheck size={18} />
        <p>
          Puzzle usage by enrolled members is charged to your token
          wallet. Creating a Shared Wallet does not reserve or transfer
          tokens. Members keep their own free-play allowance.
        </p>
      </div>

      {error && (
        <div className="shared-wallet-message shared-wallet-error" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div className="shared-wallet-message shared-wallet-success" role="status">
          {success}
        </div>
      )}

      {newWallet && (
        <div className="shared-wallet-created">
          <div className="shared-wallet-created-heading">
            <Check size={18} />
            <strong>Share your new code</strong>
          </div>

          <p>
            This code is shown only now. Copy it and send it to the
            people you want to invite.
          </p>

          <div className="shared-wallet-code-row">
            <strong className="shared-wallet-code">{newWallet.code}</strong>
            <button
              className="shared-wallet-copy-button"
              type="button"
              onClick={() => void handleCopy(newWallet.code)}
            >
              {copied ? <Check size={16} /> : <Copy size={16} />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>

          <small>
            {newWallet.max_members == null
              ? "No member limit"
              : `Up to ${newWallet.max_members} registered accounts`}
            {" · "}
            Expires: {formatDate(newWallet.expires_at)}
          </small>
        </div>
      )}

      <div className="shared-wallet-section">
        <h4>
          <Plus size={17} />
          Create a Shared Wallet
        </h4>

        <form className="shared-wallet-form" onSubmit={handleCreate}>
          <label className="shared-wallet-label" htmlFor="shared-wallet-label">
            Wallet name (optional)
          </label>
          <input
            id="shared-wallet-label"
            className="token-purchase-field"
            type="text"
            maxLength={80}
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            placeholder="e.g. Family, Friends"
          />

          <label className="shared-wallet-label" htmlFor="shared-wallet-limit">
            Maximum members (optional)
          </label>
          <input
            id="shared-wallet-limit"
            className="token-purchase-field"
            type="number"
            min="1"
            max="100000"
            step="1"
            value={maxMembers}
            onChange={(event) => setMaxMembers(event.target.value)}
            placeholder="Unlimited members"
          />
          <small className="shared-wallet-field-note">
            The limit counts unique registered accounts, not devices.
          </small>

          <label className="shared-wallet-label" htmlFor="shared-wallet-expiry">
            Expiry date (optional)
          </label>
          <input
            id="shared-wallet-expiry"
            className="token-purchase-field"
            type="date"
            min={localDateInputValue()}
            value={expiryDate}
            onChange={(event) => setExpiryDate(event.target.value)}
          />
          <small className="shared-wallet-field-note">
            The wallet expires at the end of this date in your local time.
          </small>

          <button
            className="token-purchase-primary"
            type="submit"
            disabled={creating}
          >
            {creating ? (
              <>
                <LoaderCircle size={17} className="shared-wallet-spin" />
                Creating Shared Wallet...
              </>
            ) : (
              <>
                <Plus size={17} />
                Create Shared Wallet
              </>
            )}
          </button>
        </form>
      </div>

      <div className="shared-wallet-section">
        <div className="shared-wallet-history-heading">
          <div>
            <h4>
              <Users size={17} />
              Your Shared Wallets
            </h4>
            <p className="shared-wallet-description">
              View enrolled members, usage and access settings.
            </p>
          </div>

          <button
            className="shared-wallet-refresh"
            type="button"
            onClick={() => void loadWallets()}
            disabled={loading}
            aria-label="Refresh Shared Wallet list"
            title="Refresh list"
          >
            <RefreshCw
              size={16}
              className={loading ? "shared-wallet-spin" : ""}
            />
          </button>
        </div>

        {loading && wallets.length === 0 ? (
          <p className="shared-wallet-empty">
            <LoaderCircle size={17} className="shared-wallet-spin" />
            Loading Shared Wallets...
          </p>
        ) : wallets.length === 0 ? (
          <p className="shared-wallet-empty">
            You have not created a Shared Wallet yet.
          </p>
        ) : (
          <div className="shared-wallet-list">
            {wallets.map((wallet) => {
              const status = walletStatus(wallet);
              const isBusy = busyWalletId === wallet.id;

              return (
                <article className="shared-wallet-item" key={wallet.id}>
                  <div className="shared-wallet-item-top">
                    <div>
                      <strong>
                        {wallet.label?.trim() || "Shared Wallet"}
                      </strong>
                      <span className="shared-wallet-item-date">
                        Created {formatDate(wallet.created_at)}
                      </span>
                    </div>

                    <span
                      className={`shared-wallet-status shared-wallet-status-${status.className}`}
                    >
                      {status.label}
                    </span>
                  </div>

                  <div className="shared-wallet-stats">
                    <div>
                      <strong>{wallet.member_count}</strong>
                      <span>
                        {wallet.member_count === 1 ? "Member" : "Members"}
                      </span>
                    </div>
                    <div>
                      <strong>
                        {wallet.max_members == null
                          ? "∞"
                          : wallet.max_members}
                      </strong>
                      <span>Member limit</span>
                    </div>
                    <div>
                      <strong>{wallet.used_credits}</strong>
                      <span>Puzzles played</span>
                    </div>
                  </div>

                  <div className="shared-wallet-item-details">
                    <span>
                      Expiry: {formatDate(wallet.expires_at)}
                    </span>
                    <span>
                      {wallet.remaining_credits > 0
                        ? `${wallet.remaining_credits} prepaid credits remaining`
                        : "Uses owner's live wallet balance"}
                    </span>
                  </div>

                  {wallet.members.length > 0 && (
                    <div className="shared-wallet-members">
                      <strong className="shared-wallet-members-heading">
                        Enrolled members
                      </strong>

                      {wallet.members.map((member, index) => (
                        <div
                          className="shared-wallet-member"
                          key={`${member.display_name}-${member.enrolled_at}-${index}`}
                        >
                          <div>
                            <strong>{member.display_name}</strong>
                            <span>
                              Joined {formatDate(member.enrolled_at)}
                            </span>
                          </div>
                          <div className="shared-wallet-member-usage">
                            <strong>{member.puzzle_count}</strong>
                            <span>
                              {member.puzzle_count === 1
                                ? "Puzzle"
                                : "Puzzles"}
                            </span>
                            <small>
                              Last used: {formatDateTime(member.last_used_at)}
                            </small>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {wallet.is_active && (
                    <div className="shared-wallet-actions">
                      <button
                        className="shared-wallet-action"
                        type="button"
                        onClick={() => void handleRefresh(wallet)}
                        disabled={isBusy}
                      >
                        {isBusy ? (
                          <LoaderCircle
                            size={15}
                            className="shared-wallet-spin"
                          />
                        ) : (
                          <RefreshCw size={15} />
                        )}
                        Refresh code
                      </button>

                      <button
                        className="shared-wallet-action shared-wallet-revoke"
                        type="button"
                        onClick={() => void handleRevoke(wallet)}
                        disabled={isBusy}
                      >
                        <Ban size={15} />
                        Revoke
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
