/**
 * WordQuest authentication and access-code modal.
 *
 * Authentication methods:
 * - Google sign-in using Firebase Authentication.
 * - Phone number sign-in using Firebase SMS OTP and reCAPTCHA.
 *
 * Account-linking flow:
 * 1. Firebase authenticates the player.
 * 2. The Firebase ID token is obtained.
 * 3. The existing guest device is linked to the Firebase account.
 * 4. Access-code redemption becomes available.
 *
 * The existing WordQuest device token is never replaced here.
 */

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  RecaptchaVerifier,
  onAuthStateChanged,
  signInWithPhoneNumber,
  signInWithPopup,
  type ConfirmationResult,
  type User,
} from "firebase/auth";

import { auth, googleProvider } from "./firebase";

import {
  activateAccessCode,
  linkGuestDevice,
} from "./api";

import "./AuthModal.css";

interface AuthModalProps {
  onClose: () => void;
  onLinked: () => void;
  onContinue: () => void;
}

export default function AuthModal({
  onClose,
  onLinked,
  onContinue,
}: AuthModalProps) {
  /* ============================================================
     AUTHENTICATION STATE
     ============================================================ */

  const [user, setUser] = useState<User | null>(
    auth.currentUser,
  );

  const [linked, setLinked] = useState(false);
  const [linking, setLinking] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  /* ============================================================
     PHONE OTP STATE
     ============================================================ */

  const [phoneNumber, setPhoneNumber] = useState("");
  const [otp, setOtp] = useState("");
  const [confirmation, setConfirmation] =
    useState<ConfirmationResult | null>(null);

  const recaptchaContainerRef =
    useRef<HTMLDivElement>(null);

  const recaptchaVerifierRef =
    useRef<RecaptchaVerifier | null>(null);

  /* ============================================================
     ACCESS CODE STATE
     ============================================================ */

  const [accessCode, setAccessCode] = useState("");
  const [activatingCode, setActivatingCode] = useState(false);

  /**
   * Prevents repeated linking attempts for the same Firebase user
   * while the modal remains mounted.
   */
  const linkedUidRef = useRef<string | null>(null);

  /**
   * Keeps the latest parent callback available to the Firebase
   * authentication listener without repeatedly registering it.
   */
  const onLinkedRef = useRef(onLinked);

  useEffect(() => {
    onLinkedRef.current = onLinked;
  }, [onLinked]);

  /* ============================================================
     LINK FIREBASE ACCOUNT TO EXISTING GUEST DEVICE
     ============================================================ */

  const linkAccount = useCallback(async (firebaseUser: User) => {
    if (linkedUidRef.current === firebaseUser.uid) {
      return;
    }

    setLinking(true);
    setError("");
    setMessage("Connecting your WordQuest device to your account…");

    try {
      const firebaseIdToken = await firebaseUser.getIdToken();

      /**
       * This request sends the existing X-Device-Token.
       * It does not register a new device or reset free plays.
       */
      await linkGuestDevice(firebaseIdToken);

      linkedUidRef.current = firebaseUser.uid;

      setLinked(true);
      setMessage(
        "Your account is connected. You can now redeem an access code.",
      );

      onLinkedRef.current();
    } catch (err) {
      setLinked(false);

      setError(
        err instanceof Error
          ? err.message
          : "Could not link your WordQuest device.",
      );
    } finally {
      setLinking(false);
    }
  }, []);

  /* ============================================================
     OBSERVE FIREBASE AUTHENTICATION
     ============================================================ */

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(
      auth,
      async (firebaseUser) => {
        setUser(firebaseUser);

        if (!firebaseUser) {
          setLinked(false);
          linkedUidRef.current = null;
          setMessage("");
          return;
        }

        await linkAccount(firebaseUser);
      },
    );

    return () => unsubscribe();
  }, [linkAccount]);

  /* ============================================================
     CLEAN UP reCAPTCHA
     ============================================================ */

  useEffect(() => {
    return () => {
      if (recaptchaVerifierRef.current) {
        recaptchaVerifierRef.current.clear();
        recaptchaVerifierRef.current = null;
      }
    };
  }, []);

  /* ============================================================
     GOOGLE SIGN-IN
     ============================================================ */

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setError("");
    setMessage("");

    try {
      await signInWithPopup(auth, googleProvider);
      setMessage("Google authentication successful. Linking your device…");
    } catch (err) {
      const firebaseError = err as {
        code?: string;
        message?: string;
      };

      if (
        firebaseError.code !==
        "auth/popup-closed-by-user"
      ) {
        setError(
          firebaseError.message ||
          "Google sign-in could not be completed.",
        );
      }
    } finally {
      setBusy(false);
    }
  };

  /* ============================================================
     SEND PHONE VERIFICATION CODE
     ============================================================ */

  const handleSendOtp = async () => {
    setError("");
    setMessage("");

    const normalisedPhone = phoneNumber.trim();

    /**
     * Firebase expects an international phone number.
     * Example South African number: +27821234567
     */
    if (!/^\+[1-9]\d{7,14}$/.test(normalisedPhone)) {
      setError(
        "Enter your phone number in international format, for example +27821234567.",
      );
      return;
    }

    if (!recaptchaContainerRef.current) {
      setError(
        "The security verification could not be loaded. Please refresh the page.",
      );
      return;
    }

    setBusy(true);

    try {
      if (recaptchaVerifierRef.current) {
        recaptchaVerifierRef.current.clear();
        recaptchaVerifierRef.current = null;
      }

      const verifier = new RecaptchaVerifier(
        auth,
        recaptchaContainerRef.current,
        {
          size: "normal",
          callback: () => {
            setError("");
          },
          "expired-callback": () => {
            setError(
              "The security verification expired. Please try again.",
            );
          },
        },
      );

      recaptchaVerifierRef.current = verifier;

      await verifier.render();

      const result = await signInWithPhoneNumber(
        auth,
        normalisedPhone,
        verifier,
      );

      setConfirmation(result);

      setMessage(
        "Verification code sent. Please check your phone.",
      );
    } catch (err) {
      const firebaseError = err as {
        message?: string;
      };

      setError(
        firebaseError.message ||
        "Could not send the verification code.",
      );

      if (recaptchaVerifierRef.current) {
        recaptchaVerifierRef.current.clear();
        recaptchaVerifierRef.current = null;
      }
    } finally {
      setBusy(false);
    }
  };

  /* ============================================================
     VERIFY PHONE OTP
     ============================================================ */

  const handleVerifyOtp = async () => {
    if (!confirmation) {
      setError("Request a verification code first.");
      return;
    }

    if (!/^\d{6}$/.test(otp.trim())) {
      setError("Enter the six-digit verification code.");
      return;
    }

    setBusy(true);
    setError("");
    setMessage("");

    try {
      await confirmation.confirm(otp.trim());

      setMessage(
        "Phone verified successfully. Linking your device…",
      );
    } catch (err) {
      const firebaseError = err as {
        message?: string;
      };

      setError(
        firebaseError.message ||
        "The verification code is invalid or expired.",
      );
    } finally {
      setBusy(false);
    }
  };

  /* ============================================================
     RETRY ACCOUNT LINKING
     ============================================================ */

  const handleRetryLink = async () => {
    if (!user) return;

    setError("");
    await linkAccount(user);
  };

  /* ============================================================
     ACCESS-CODE ACTIVATION
     ============================================================ */

  const handleActivateCode = async () => {
    if (!user || !linked) {
      setError(
        "Please sign in and connect your device before redeeming an access code.",
      );
      return;
    }

    if (!/^\d{6}$/.test(accessCode.trim())) {
      setError("Enter a valid six-digit access code.");
      return;
    }

    setActivatingCode(true);
    setError("");
    setMessage("");

    try {
      const firebaseIdToken = await user.getIdToken();
      await activateAccessCode(accessCode.trim(), firebaseIdToken);

      setAccessCode("");

      setMessage(
        "Access code activated successfully on this device.",
      );

      onLinkedRef.current();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not activate this access code.",
      );
    } finally {
      setActivatingCode(false);
    }
  };

  /* ============================================================
     MODAL USER INTERFACE
     ============================================================ */

  return (
    <div
      className="auth-modal-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        className="auth-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
      >
        <button
          className="auth-modal-close"
          type="button"
          onClick={onClose}
          aria-label="Close authentication window"
        >
          ×
        </button>

        <div className="auth-modal-brand">
          <span className="auth-modal-brand-icon">W</span>
          <span>WordQuest account</span>
        </div>

        <h2 id="auth-modal-title">
          {user ? "Your account" : "Continue your quest"}
        </h2>

        <p className="auth-modal-intro">
          {user
            ? "Your WordQuest account and device connection."
            : "Sign in to connect your progress and unlock access-code features."}
        </p>

        {/* SIGNED-IN ACCOUNT */}

        {user ? (
          <div className="auth-account-summary">
            <div className="auth-account-avatar">
              {(user.displayName || user.email || user.phoneNumber || "W")
                .charAt(0)
                .toUpperCase()}
            </div>

            <div className="auth-account-details">
              <strong>
                {user.displayName || "WordQuest player"}
              </strong>

              <span>
                {user.email || user.phoneNumber || "Signed in"}
              </span>
            </div>
          </div>
        ) : (
          <>
            {/* GOOGLE SIGN-IN */}

            <button
              className="auth-google-button"
              type="button"
              disabled={busy}
              onClick={handleGoogleSignIn}
            >
              <span className="auth-google-mark">G</span>
              Continue with Google
            </button>

            <div className="auth-divider">
              <span>or use your phone</span>
            </div>

            {/* PHONE NUMBER */}

            <label
              className="auth-field-label"
              htmlFor="auth-phone"
            >
              Phone number
            </label>

            <input
              id="auth-phone"
              className="auth-input"
              type="tel"
              autoComplete="tel"
              placeholder="+27821234567"
              value={phoneNumber}
              onChange={(event) =>
                setPhoneNumber(event.target.value)
              }
              disabled={busy || !!confirmation}
            />

            {!confirmation ? (
              <button
                className="auth-primary-button"
                type="button"
                disabled={busy}
                onClick={handleSendOtp}
              >
                {busy ? "Please wait…" : "Send verification code"}
              </button>
            ) : (
              <>
                <label
                  className="auth-field-label"
                  htmlFor="auth-otp"
                >
                  Six-digit verification code
                </label>

                <input
                  id="auth-otp"
                  className="auth-input auth-otp-input"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="000000"
                  value={otp}
                  onChange={(event) =>
                    setOtp(
                      event.target.value
                        .replace(/\D/g, "")
                        .slice(0, 6),
                    )
                  }
                />

                <button
                  className="auth-primary-button"
                  type="button"
                  disabled={busy}
                  onClick={handleVerifyOtp}
                >
                  {busy ? "Verifying…" : "Verify phone number"}
                </button>

                <button
                  className="auth-text-button"
                  type="button"
                  onClick={() => {
                    setConfirmation(null);
                    setOtp("");
                    setMessage("");
                    setError("");
                  }}
                >
                  Use a different phone number
                </button>
              </>
            )}

            <div
              ref={recaptchaContainerRef}
              className="auth-recaptcha"
            />
          </>
        )}

        {/* ACCOUNT LINK STATUS */}

        {user && (
          <div className="auth-link-status">
            {linking ? (
              <span>Connecting your device…</span>
            ) : linked ? (
              <span className="auth-success-text">
                ✓ Device successfully linked
              </span>
            ) : (
              <>
                <span>
                  Your account is signed in, but device linking needs attention.
                </span>

                <button
                  className="auth-text-button"
                  type="button"
                  onClick={handleRetryLink}
                >
                  Retry device connection
                </button>
              </>
            )}
          </div>
        )}

        {/* ACCESS CODE: ONLY AFTER ACCOUNT LINKING */}

        {user && linked && (
          <div className="auth-access-section">
            <div className="auth-access-heading">
              <strong>Have an access code?</strong>
              <span>
                Redeem a shared or prepaid WordQuest code.
              </span>
            </div>

            <label
              className="auth-field-label"
              htmlFor="auth-access-code"
            >
              Six-digit access code
            </label>

            <div className="auth-code-row">
              <input
                id="auth-access-code"
                className="auth-input"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="000000"
                value={accessCode}
                onChange={(event) =>
                  setAccessCode(
                    event.target.value
                      .replace(/\D/g, "")
                      .slice(0, 6),
                  )
                }
              />

              <button
                className="auth-primary-button"
                type="button"
                disabled={activatingCode}
                onClick={handleActivateCode}
              >
                {activatingCode ? "Activating…" : "Redeem"}
              </button>
            </div>
          </div>
        )}

        {/* CONTINUE TO WORDQUEST AFTER SUCCESSFUL DEVICE LINKING */}

        {user && linked && !linking && (
          <button
            className="auth-continue-button"
            type="button"
            onClick={onContinue}
          >
            Continue to WordQuest
          </button>
        )}

        {/* FEEDBACK */}

        {error && (
          <div className="auth-error" role="alert">
            {error}
          </div>
        )}

        {message && !error && (
          <div className="auth-message" role="status">
            {message}
          </div>
        )}

        <p className="auth-modal-footer">
          Your guest device and existing free-play history are preserved.
        </p>
      </section>
    </div>
  );
}
