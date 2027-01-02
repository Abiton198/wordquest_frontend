
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CircleHelp,
  Clock3,
  Compass,
  Flame,
  Grid3X3,
  LoaderCircle,
  RefreshCw,
  Search,
  Sparkles,
  Sun,
  Moon,
  Trophy,
  X,
} from "lucide-react";

import {
  generatePuzzle,
  getCategories,
  getCategoryWords,
  getActivePuzzleProgress,
  validateSelection,
  registerGuestDevice,
  getDeviceStatus,
  getWallet,
} from "./api";

import type { VocabularyWord, WalletRead } from "./api";

import {
  onAuthStateChanged,
  signOut,
  type User,
} from "firebase/auth";

import { auth } from "./firebase";

import AuthModal from "./AuthModal";
import TokenPurchasePanel from "./TokenPurchasePanel";
import TokenVoucherPanel from "./TokenVoucherPanel";
import SharedWalletPanel from "./SharedWalletPanel";

import type {
  Category,
  CellPosition,
  Difficulty,
  FoundWord,
  Puzzle,
  PuzzleProgress,
} from "./types";

/* ============================================================
   TYPES AND INTERFACES
   ============================================================ */

type Screen = "home" | "game" | "account";

type Feedback = {
  kind: "success" | "error";
  text: string;
  cells: string[];
} | null;

/**
 * Props required by the reusable WordMeaningButton component.
 */
interface WordMeaningButtonProps {
  word: string;
  index: number;
  isFound: boolean;
  isActive: boolean;
  meaning?: VocabularyWord;
  loading: boolean;
  onHover: () => void;
  onClick: () => void;
}

/**
 * Props required by the reusable WordMeaningModal component.
 */
interface WordMeaningModalProps {
  word: string;
  meaning?: VocabularyWord;
  loading: boolean;
  error: string;
  onClose: () => void;
}

/* ============================================================
   FALLBACK DATA AND GAME SETTINGS
   ============================================================ */

/**
 * Fallback categories are displayed if the category API cannot
 * be reached. These are not real database category IDs.
 *
 * Puzzle generation is therefore disabled until real categories
 * are successfully loaded from the backend.
 */
const fallbackCategories: Category[] = [
  {
    id: "science",
    name: "Science",
    description: "Discover the world around you",
  },
  {
    id: "technology",
    name: "Technology",
    description: "Explore ideas shaping tomorrow",
  },
  {
    id: "agriculture",
    name: "Agriculture",
    description: "From soil to sustainability",
  },
  {
    id: "sports",
    name: "Sports",
    description: "Find the language of the game",
  },
  {
    id: "nature",
    name: "Nature",
    description: "Explore the living world",
  },
];

/**
 * Difficulty options and their expected grid dimensions.
 */
const difficulties: {
  id: Difficulty;
  label: string;
  description: string;
  size: string;
}[] = [
    {
      id: "easy",
      label: "Easy",
      description: "A relaxed warm-up",
      size: "8 × 8",
    },
    {
      id: "medium",
      label: "Medium",
      description: "A little more challenge",
      size: "12 × 12",
    },
    {
      id: "hard",
      label: "Hard",
      description: "For word explorers",
      size: "16 × 16",
    },
  ];

/* ============================================================
   REUSABLE WORD MEANING BUTTON
   ============================================================ */

/**
 * Displays a word in the puzzle's word list.
 *
 * Features:
 * - Shows whether the word has been found.
 * - Displays a definition preview on hover.
 * - Opens the complete word meaning when clicked.
 * - Displays a loading message while vocabulary is retrieved.
 *
 * The parent component supplies the vocabulary and callbacks.
 */
function WordMeaningButton({
  word,
  index,
  isFound,
  isActive,
  meaning,
  loading,
  onHover,
  onClick,
}: WordMeaningButtonProps) {
  const [hovered, setHovered] = useState(false);

  const previewText =
    meaning?.definition ||
    meaning?.clue ||
    "Meaning not available yet.";

  return (
    <li className={isFound ? "word-found" : ""}>
      <div
        className="word-meaning-wrapper"
        onMouseEnter={() => {
          setHovered(true);
          onHover();
        }}
        onMouseLeave={() => setHovered(false)}
      >
        <button
          type="button"
          className="word-meaning-trigger"
          onClick={onClick}
          aria-label={`Show meaning of ${word}`}
          aria-expanded={isActive}
          title={`Click to see the meaning of ${word}`}
        >
          <span className="word-check">
            {isFound ? <Check size={13} /> : index + 1}
          </span>

          <span>{word}</span>

          <BookOpen
            className="word-meaning-icon"
            size={15}
          />

          {isFound && (
            <span className="found-label">FOUND</span>
          )}
        </button>

        {hovered && (
          <div className="word-hover-preview" role="tooltip">
            <strong>{word}</strong>

            {loading && !meaning ? (
              <span className="hover-loading">
                Loading meaning…
              </span>
            ) : (
              <span>{previewText}</span>
            )}

            <small>Click to read more</small>
          </div>
        )}
      </div>
    </li>
  );
}

/* ============================================================
   REUSABLE WORD MEANING MODAL
   ============================================================ */

/**
 * Displays the complete meaning of a selected word.
 *
 * Closing methods:
 * - Close icon.
 * - Backdrop click.
 * - Got it button.
 * - Escape key, handled by the parent component.
 */

function WordMeaningModal({
  word,
  meaning,
  loading,
  error,
  onClose,
}: WordMeaningModalProps) {
  const definition = meaning?.definition;
  const clue = meaning?.clue;

  return (
    <div
      className="meaning-modal-overlay"
      onClick={onClose}
      role="presentation"
    >
      <section
        className="meaning-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="meaning-modal-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="meaning-modal-close"
          onClick={onClose}
          aria-label="Close word meaning"
          title="Close"
        >
          <X size={19} />
        </button>

        <div className="meaning-modal-label">
          <BookOpen size={17} />
          WORD DISCOVERY
        </div>

        <h2 id="meaning-modal-title">{word}</h2>

        <div className="meaning-modal-divider" />

        {loading ? (
          <div className="meaning-loading">
            <LoaderCircle className="spin" size={20} />
            Looking up the meaning…
          </div>
        ) : error ? (
          <p className="meaning-error">{error}</p>
        ) : definition ? (
          <p className="meaning-definition">{definition}</p>
        ) : clue ? (
          <p className="meaning-definition">{clue}</p>
        ) : (
          <p className="meaning-unavailable">
            Meaning not available yet. We are still expanding
            the WordQuest vocabulary library.
          </p>
        )}

        {definition && clue && (
          <div className="meaning-clue">
            <span className="meaning-clue-label">Clue</span>
            <span>{clue}</span>
          </div>
        )}

        <button
          type="button"
          className="meaning-modal-confirm"
          onClick={onClose}
        >
          Got it <Check size={17} />
        </button>
      </section>
    </div>
  );
}


/* ============================================================
   GAME HELPER FUNCTIONS
   ============================================================ */

/**
 * Converts a grid coordinate into a unique string key.
 */
function keyOf(pos: CellPosition): string {
  return `${pos.row}-${pos.col}`;
}

/**
 * Calculates all cells between two selected coordinates.
 *
 * Only horizontal, vertical and diagonal selections are valid.
 * Invalid slopes return an empty array.
 */
function getLine(
  start: CellPosition,
  end: CellPosition,
): CellPosition[] {
  const rowDiff = end.row - start.row;
  const colDiff = end.col - start.col;

  const steps = Math.max(
    Math.abs(rowDiff),
    Math.abs(colDiff),
  );

  if (steps === 0) return [start];

  const rowStep = rowDiff / steps;
  const colStep = colDiff / steps;

  if (
    !Number.isInteger(rowStep) ||
    !Number.isInteger(colStep)
  ) {
    return [];
  }

  return Array.from({ length: steps + 1 }, (_, i) => ({
    row: start.row + rowStep * i,
    col: start.col + colStep * i,
  }));
}

/**
 * Supports the different correctness field names that may
 * be returned by the backend.
 */
function resultIsCorrect(
  result: Record<string, unknown>,
): boolean {
  return (
    result.is_correct === true ||
    result.correct === true ||
    result.valid === true
  );
}

/* ============================================================
   MAIN WORDQUEST APPLICATION
   ============================================================ */

export default function App() {
  /* ----------------------------------------------------------
     GENERAL APPLICATION STATE
     ---------------------------------------------------------- */


  // ----------------------------------------------------------
  // APPLICATION COLOUR THEME
  // ----------------------------------------------------------
  // The player's theme preference is stored locally so it
  // remains selected when WordQuest is refreshed or reopened.
  //
  // Light mode is used for first-time visitors. If browser
  // storage is unavailable, the theme still works for the
  // current session.
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    try {
      return window.localStorage.getItem("wordquest-theme") === "dark"
        ? "dark"
        : "light";
    } catch {
      return "light";
    }
  });

  // Apply the selected theme to the entire document.
  // The data-theme attribute is used by the theme CSS rules.
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;

    try {
      window.localStorage.setItem("wordquest-theme", theme);
    } catch {
      // Theme switching remains available if storage is blocked.
    }
  }, [theme]);

  const [screen, setScreen] = useState<Screen>("home");

  // Tracks the signed-in Firebase player across all application screens.
  const [currentUser, setCurrentUser] = useState<User | null>(
    auth.currentUser,
  );

  // Set from the backend so Firebase sign-in is not mistaken for device linking.
  const [deviceLinked, setDeviceLinked] = useState<boolean | null>(null);

  // The backend remains the authoritative source for the player's wallet.
  const [wallet, setWallet] = useState<WalletRead | null>(null);
  const [walletLoading, setWalletLoading] = useState(false);
  const [walletError, setWalletError] = useState("");

  // Prevent repeated completion refreshes for the same puzzle.
  const walletCompletionRefreshRef = useRef<string | null>(null);

  const [categories, setCategories] =
    useState<Category[]>(fallbackCategories);

  // Keep the landing page focused until the player expands the topic list.
  const [showAllCategories, setShowAllCategories] = useState(false);

  const [categoryId, setCategoryId] = useState<string>(
    String(fallbackCategories[0].id),
  );

  const [difficulty, setDifficulty] =
    useState<Difficulty>("easy");

  // Controls the category/difficulty selection modal shown after
  // the player completes a puzzle and chooses New Puzzle.
  const [newPuzzleModalOpen, setNewPuzzleModalOpen] = useState(false);

  // Temporary selections are committed only when the player confirms.
  const [draftCategoryId, setDraftCategoryId] = useState<string>(
    String(fallbackCategories[0].id),
  );

  const [draftDifficulty, setDraftDifficulty] =
    useState<Difficulty>("easy");

  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);

  const [loading, setLoading] = useState(false);

  const [loadingCategories, setLoadingCategories] =
    useState(true);

  const [error, setError] = useState("");

  const [apiOnline, setApiOnline] = useState<boolean | null>(
    null,
  );

  /**
   * Number of free puzzle plays remaining on this device.
   *
   * The backend is the authoritative source of this value.
   * The frontend only displays the returned value.
   */
  const [freePlaysRemaining, setFreePlaysRemaining] =
    useState<number | null>(null);

  /**
   * Indicates that guest registration or recovery has succeeded.
   *
   * Puzzle generation is blocked until this is true.
   */
  const [guestReady, setGuestReady] = useState(false);

  /**
   * The unfinished puzzle returned by the backend for this device.
   * It remains set while the player is away from the game screen.
   */
  const [activeProgress, setActiveProgress] =
    useState<PuzzleProgress | null>(null);

  /**
   * New puzzle creation remains blocked until the backend confirms
   * whether this device already has an unfinished puzzle.
   */
  const [progressCheckComplete, setProgressCheckComplete] =
    useState(false);

  const [progressCheckError, setProgressCheckError] =
    useState("");

  /**
   * Guest registration errors are kept separate from general
   * puzzle errors so that one request does not overwrite another.
   */
  const [guestError, setGuestError] = useState("");

  /**
   * Controls the Firebase sign-in and access-code modal.
   */
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Keep the navigation profile up to date when Firebase auth changes.
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
    });

    return unsubscribe;
  }, []);

  /* ----------------------------------------------------------
     GAME PROGRESS STATE
     ---------------------------------------------------------- */

  const [found, setFound] = useState<FoundWord[]>([]);

  const [selectionStart, setSelectionStart] =
    useState<CellPosition | null>(null);

  const [selectionEnd, setSelectionEnd] =
    useState<CellPosition | null>(null);

  const [dragging, setDragging] = useState(false);

  const [feedback, setFeedback] = useState<Feedback>(null);

  const [checking, setChecking] = useState(false);

  const [elapsed, setElapsed] = useState(0);

  /* ----------------------------------------------------------
     WORD MEANING STATE
     ---------------------------------------------------------- */

  const [activeMeaningWord, setActiveMeaningWord] =
    useState<string | null>(null);

  const [meaningLoading, setMeaningLoading] = useState(false);

  const [meaningError, setMeaningError] = useState("");

  const [hoveredMeaningLoading, setHoveredMeaningLoading] =
    useState(false);

  /**
   * Vocabulary entries are cached by uppercase word.
   */
  const [vocabularyCache, setVocabularyCache] = useState<
    Record<string, VocabularyWord>
  >({});

  /**
   * Prevents duplicate category vocabulary requests.
   */
  const vocabularyRequestRef = useRef<Promise<void> | null>(
    null,
  );

  /* ----------------------------------------------------------
     DOM AND POINTER REFERENCES
     ---------------------------------------------------------- */

  const gridRef = useRef<HTMLDivElement>(null);

  const pointerId = useRef<number | null>(null);

  /* ==========================================================
     LOAD BACKEND CATEGORIES
     ========================================================== */

  /**
   * Loads categories from the backend.
   *
   * Successful results replace the fallback categories.
   * If the API fails, fallback categories remain visible but
   * puzzle generation stays disabled.
   */
  useEffect(() => {
    let active = true;

    async function loadCategories() {
      try {
        const items = await getCategories();

        if (!active) return;

        if (items.length > 0) {
          setCategories(items);
          setCategoryId(String(items[0].id));
        }

        setApiOnline(true);
        setError("");
      } catch (err) {
        if (!active) return;

        setApiOnline(false);

        setError(
          err instanceof Error
            ? err.message
            : "Could not connect to the category service.",
        );
      } finally {
        if (active) {
          setLoadingCategories(false);
        }
      }
    }

    loadCategories();

    return () => {
      active = false;
    };
  }, []);

  /* ==========================================================
     REGISTER OR RECOVER GUEST DEVICE
     ========================================================== */

  /**
   * Registers this browser/device with the backend.
   *
   * registerGuestDevice() is responsible for:
   * - Creating a device when no saved device token exists.
   * - Recovering an existing device when a token is available.
   * - Saving a newly issued token in localStorage.
   *
   * The backend returns the authoritative free-play allowance.
   */
  useEffect(() => {
    let active = true;

    async function initialiseGuestSession() {
      try {
        setGuestError("");

        const session = await registerGuestDevice();

        if (!active) return;

        setFreePlaysRemaining(
          session.free_plays_remaining,
        );

        setGuestReady(true);
      } catch (err) {
        if (!active) return;

        setGuestReady(false);

        setGuestError(
          err instanceof Error
            ? err.message
            : "Could not register this device.",
        );
      }
    }

    initialiseGuestSession();

    return () => {
      active = false;
    };
  }, []);

  /* ==========================================================
     RESTORE UNFINISHED PUZZLE PROGRESS
     ========================================================== */

  /**
   * Check for an unfinished puzzle only after the device token
   * has been registered or recovered successfully.
   *
   * This is a read-only request. It never creates a puzzle or
   * deducts free plays, tokens, wallet credits or access-code credits.
   *
   * If the lookup fails, new puzzle creation remains blocked.
   */
  useEffect(() => {
    if (!guestReady) return;

    let active = true;

    async function restoreActiveProgress() {
      setProgressCheckComplete(false);
      setProgressCheckError("");

      try {
        const savedProgress = await getActivePuzzleProgress();

        if (!active) return;

        setActiveProgress(savedProgress);
        setProgressCheckComplete(true);
      } catch (err) {
        if (!active) return;

        setProgressCheckError(
          err instanceof Error
            ? err.message
            : "Could not check for an unfinished puzzle.",
        );
      }
    }

    void restoreActiveProgress();

    return () => {
      active = false;
    };
  }, [guestReady]);

  /* ==========================================================
     GAME TIMER
     ========================================================== */

  /**
   * Runs the timer only while an active puzzle is displayed.
   */
  useEffect(() => {
    if (screen !== "game" || !puzzle) return;

    const timer = window.setInterval(() => {
      setElapsed((value) => value + 1);
    }, 1000);

    return () => window.clearInterval(timer);
  }, [screen, puzzle]);

  /* ==========================================================
     MODAL KEYBOARD HANDLING
     ========================================================== */

  /**
   * Closes the word meaning modal when Escape is pressed.
   */
  useEffect(() => {
    if (!activeMeaningWord) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActiveMeaningWord(null);
        setMeaningError("");
      }
    };

    window.addEventListener("keydown", handleEscape);

    return () => {
      window.removeEventListener("keydown", handleEscape);
    };
  }, [activeMeaningWord]);

  /* ==========================================================
     DERIVED GAME VALUES
     ========================================================== */

  /**
   * All grid cells already used by correctly found words.
   */
  const foundSet = useMemo(
    () => new Set(found.flatMap((item) => item.cells)),
    [found],
  );

  /**
   * Cells currently highlighted during pointer selection.
   */
  const previewCells = useMemo(
    () =>
      selectionStart && selectionEnd
        ? getLine(selectionStart, selectionEnd).map(keyOf)
        : [],
    [selectionStart, selectionEnd],
  );

  /**
   * Cells highlighted by the most recent validation feedback.
   */
  const feedbackCells = useMemo(
    () => new Set(feedback?.cells ?? []),
    [feedback],
  );

  /**
   * Puzzle completion percentage.
   */
  const progress = puzzle
    ? Math.round(
      (found.length / puzzle.word_list.length) * 100,
    )
    : 0;

  /**
   * Indicates whether every puzzle word has been found.
   */
  const allFound =
    !!puzzle && found.length >= puzzle.word_list.length;

  /**
   * Currently selected category.
   */
  const selectedCategory = categories.find(
    (item) => String(item.id) === String(categoryId),
  );

  /**
   * Display three categories initially. If the player selects a category
   * outside the first three, keep that selected category visible when
   * the category list is collapsed again.
   */
  const visibleCategories: Category[] =
    showAllCategories || categories.length <= 3
      ? categories
      : categories.slice(0, 3).some(
          (item) => String(item.id) === String(categoryId),
        )
        ? categories.slice(0, 3)
        : [
            ...categories.slice(0, 2),
            ...(selectedCategory ? [selectedCategory] : []),
          ];

  /**
   * Actual grid dimension returned by the backend.
   */
  const gridSize = puzzle?.grid?.length ?? 8;

  /**
   * Vocabulary record displayed by the meaning modal.
   */
  const activeMeaning = activeMeaningWord
    ? vocabularyCache[activeMeaningWord]
    : undefined;

  /* ==========================================================
     VOCABULARY LOOKUP AND CACHING
     ========================================================== */

  /**
   * Downloads vocabulary for the selected category.
   *
   * Entries are cached by uppercase word to avoid repeated
   * API requests when the player hovers or clicks a word.
   */
  const loadVocabulary = useCallback(async () => {
    if (vocabularyRequestRef.current) {
      return vocabularyRequestRef.current;
    }

    const request = (async () => {
      try {
        const vocabulary = await getCategoryWords(categoryId);

        const newCache: Record<string, VocabularyWord> = {};

        vocabulary.forEach((entry) => {
          const normalisedWord = entry.word
            .trim()
            .toUpperCase();

          newCache[normalisedWord] = entry;
        });

        setVocabularyCache((current) => ({
          ...current,
          ...newCache,
        }));
      } finally {
        vocabularyRequestRef.current = null;
      }
    })();

    vocabularyRequestRef.current = request;

    return request;
  }, [categoryId]);

  /**
   * Ensures that a requested word is present in the cache.
   */
  const ensureWordMeaning = useCallback(
    async (word: string) => {
      const normalisedWord = word.trim().toUpperCase();

      if (vocabularyCache[normalisedWord]) {
        return vocabularyCache[normalisedWord];
      }

      await loadVocabulary();

      return undefined;
    },
    [vocabularyCache, loadVocabulary],
  );

  /**
   * Opens or closes the complete word meaning modal.
   */
  const handleWordMeaning = useCallback(
    async (word: string) => {
      const normalisedWord = word.trim().toUpperCase();

      if (activeMeaningWord === normalisedWord) {
        setActiveMeaningWord(null);
        setMeaningError("");
        return;
      }

      setActiveMeaningWord(normalisedWord);
      setMeaningError("");

      if (vocabularyCache[normalisedWord]) {
        setMeaningLoading(false);
        return;
      }

      setMeaningLoading(true);

      try {
        await ensureWordMeaning(normalisedWord);
      } catch (err) {
        setMeaningError(
          err instanceof Error
            ? err.message
            : "Could not load the meaning of this word.",
        );
      } finally {
        setMeaningLoading(false);
      }
    },
    [
      activeMeaningWord,
      vocabularyCache,
      ensureWordMeaning,
    ],
  );

  /**
   * Retrieves a word meaning when the player hovers over it.
   */
  const handleWordHover = useCallback(
    async (word: string) => {
      const normalisedWord = word.trim().toUpperCase();

      if (vocabularyCache[normalisedWord]) return;

      setHoveredMeaningLoading(true);

      try {
        await ensureWordMeaning(normalisedWord);
      } catch (err) {
        console.error(
          "Could not load hover word meaning:",
          err,
        );
      } finally {
        setHoveredMeaningLoading(false);
      }
    },
    [vocabularyCache, ensureWordMeaning],
  );

  /**
   * Closes the meaning modal and clears its error.
   */
  const closeMeaningPopup = useCallback(() => {
    setActiveMeaningWord(null);
    setMeaningError("");
    setMeaningLoading(false);
  }, []);

  /* ==========================================================
     REFRESH DEVICE STATUS
     ========================================================== */

  /**
   * Retrieves the latest free-play allowance from the backend.
   *
   * This function is deliberately separate from puzzle creation.
   * A status-refresh failure must never invalidate a puzzle that
   * the backend has already successfully created.
   */
  const refreshDeviceStatus = useCallback(async () => {
    try {
      const status = await getDeviceStatus();

      setFreePlaysRemaining(
        status.free_plays_remaining,
      );
      setDeviceLinked(status.linked_to_account);
    } catch (err) {
      console.warn(
        "Could not refresh the device free-play status:",
        err,
      );
    }
  }, []);

  /* ==========================================================
     REFRESH TOKEN WALLET
     ========================================================== */

  /**
   * Retrieves the latest wallet balance from the backend.
   *
   * Only authenticated players with a linked device can view
   * their account wallet. No balance is changed by this request.
   */
  const refreshWallet = useCallback(async () => {
    if (!currentUser || deviceLinked !== true) {
      setWallet(null);
      setWalletError("");
      setWalletLoading(false);
      return;
    }

    setWalletLoading(true);
    setWalletError("");

    try {
      const firebaseIdToken = await currentUser.getIdToken();
      const latestWallet = await getWallet(firebaseIdToken);

      setWallet(latestWallet);
    } catch (err) {
      console.warn("Could not refresh the token wallet:", err);

      setWalletError(
        err instanceof Error
          ? err.message
          : "Wallet is temporarily unavailable.",
      );
    } finally {
      setWalletLoading(false);
    }
  }, [currentUser, deviceLinked]);

  // Load the wallet when the account is signed in and the device is linked.
  useEffect(() => {
    if (currentUser && deviceLinked === true) {
      void refreshWallet();
    } else {
      setWallet(null);
      setWalletError("");
      setWalletLoading(false);
    }
  }, [currentUser, deviceLinked, refreshWallet]);

  /**
   * Refresh the displayed wallet once when a puzzle is completed.
   *
   * Puzzle usage is charged by the backend when the puzzle starts.
   * This completion refresh only reads the latest balance.
   */
  useEffect(() => {
    if (
      !allFound ||
      !puzzle ||
      !currentUser ||
      deviceLinked !== true
    ) {
      return;
    }

    const completedPuzzleId = String(puzzle.id);

    if (walletCompletionRefreshRef.current === completedPuzzleId) {
      return;
    }

    walletCompletionRefreshRef.current = completedPuzzleId;
    void refreshWallet();
  }, [allFound, puzzle, currentUser, deviceLinked, refreshWallet]);

  /* ==========================================================
     START AND RESTART PUZZLE
     ========================================================== */

  /**
   * Starts a new puzzle using the selected category and difficulty.
   *
   * The backend handles:
   * - Device verification.
   * - Free-play allowance.
   * - Token credits after free plays are exhausted.
   * - Idempotency and duplicate request protection.
   * - Puzzle creation and play history.
   *
   * The frontend does not deduct tokens or decide whether a
   * player is entitled to start a puzzle.
   */
  const startGame = useCallback(async (
    requestedCategoryId: string = categoryId,
    requestedDifficulty: Difficulty = difficulty,
  ) => {
    if (!progressCheckComplete) {
      setError(
        progressCheckError ||
          "Please wait while we check for an unfinished puzzle.",
      );
      return;
    }

    if (activeProgress && !activeProgress.completed) {
      setError(
        "Finish your unfinished puzzle first. Choose Continue puzzle to resume it.",
      );
      return;
    }

    const requestedCategory = categories.find(
      (item) => String(item.id) === String(requestedCategoryId),
    );

    if (apiOnline !== true || !requestedCategory) {
      setError(
        "Please wait for the category service to connect before starting a puzzle.",
      );
      return;
    }

    if (!guestReady) {
      setError(
        "Your device registration is still loading. Please try again shortly.",
      );
      return;
    }

    // A signed-in player must use the device linked to their account.
    if (currentUser && deviceLinked !== true) {
      setError(
        "Your account is signed in, but this device is not connected yet. Please connect it to continue.",
      );
      setAuthModalOpen(true);
      return;
    }

    setLoading(true);
    setError("");

    setFound([]);
    setFeedback(null);
    setElapsed(0);

    setSelectionStart(null);
    setSelectionEnd(null);

    setDragging(false);
    pointerId.current = null;

    setActiveMeaningWord(null);
    setMeaningError("");
    setMeaningLoading(false);
    setHoveredMeaningLoading(false);

    setVocabularyCache({});
    vocabularyRequestRef.current = null;

    try {
      /**
       * Keep device metering and idempotency protection. When signed
       * in, also send a fresh Firebase ID token for wallet authorization.
       */
      const firebaseIdToken = currentUser
        ? await currentUser.getIdToken()
        : undefined;

      const nextPuzzle = await generatePuzzle(
        requestedCategoryId,
        requestedDifficulty,
        undefined,
        firebaseIdToken,
      );

      if (
        !nextPuzzle.grid?.length ||
        !nextPuzzle.word_list?.length
      ) {
        throw new Error(
          "The API returned an incomplete puzzle. Check the backend response schema.",
        );
      }

      /**
       * Open the puzzle immediately after successful creation.
       *
       * Do not make the game dependent on a separate device-status
       * request because the backend may already have committed
       * the puzzle and its free-play/token transaction.
       */
      setPuzzle(nextPuzzle);
      setActiveProgress({
        puzzle: nextPuzzle,
        found_words: [],
        words_found: 0,
        total_words: nextPuzzle.word_list.length,
        completed: false,
      });
      setScreen("game");
      setApiOnline(true);

      /**
       * Refresh the free-play counter separately.
       *
       * Failure here does not interrupt the active puzzle.
       */
      void refreshDeviceStatus();

      // Read the latest wallet after puzzle-start metering has completed.
      if (currentUser) {
        void refreshWallet();
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not create a puzzle.",
      );

      /**
       * Do not set apiOnline to false here.
       *
       * Errors such as HTTP 402 (free plays exhausted or no token
       * credits) do not mean that the API is offline.
       */
    } finally {
      setLoading(false);
    }
  }, [
    apiOnline,
    categories,
    selectedCategory,
    guestReady,
    activeProgress,
    progressCheckComplete,
    progressCheckError,
    categoryId,
    difficulty,
    currentUser,
    deviceLinked,
    refreshDeviceStatus,
    refreshWallet,
  ]);

  /* ==========================================================
     RESUME AN UNFINISHED PUZZLE
     ========================================================== */

  /**
   * Reloads the latest saved puzzle progress from the backend.
   *
   * The returned word coordinates are converted into the same
   * cell-key format used by the normal game highlighting logic.
   * This request never creates or charges for a puzzle.
   */
  const resumeGame = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const savedProgress = await getActivePuzzleProgress();

      if (!savedProgress || savedProgress.completed) {
        setActiveProgress(null);
        setError(
          "There is no unfinished puzzle to resume. You can start a new quest.",
        );
        return;
      }

      const restoredWords: FoundWord[] =
        savedProgress.found_words.map((item) => ({
          word: item.word.trim().toUpperCase(),
          cells: getLine(
            { row: item.start_row, col: item.start_col },
            { row: item.end_row, col: item.end_col },
          ).map(keyOf),
        }));

      setPuzzle(savedProgress.puzzle);
      setFound(restoredWords);
      setActiveProgress(savedProgress);

      setFeedback(null);
      setElapsed(0);
      setSelectionStart(null);
      setSelectionEnd(null);
      setDragging(false);
      pointerId.current = null;

      setActiveMeaningWord(null);
      setMeaningError("");
      setMeaningLoading(false);
      setHoveredMeaningLoading(false);
      setVocabularyCache({});
      vocabularyRequestRef.current = null;

      setScreen("game");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not resume your saved puzzle.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  /* ==========================================================
     GRID POINTER HELPERS
     ========================================================== */

  /**
   * Finds the grid coordinate represented by an HTML element.
   *
   * Grid buttons contain data-row and data-col attributes.
   */
  const cellFromTarget = (
    target: EventTarget | null,
  ): CellPosition | null => {
    if (!(target instanceof HTMLElement)) return null;

    const cell = target.closest<HTMLElement>(
      "[data-row][data-col]",
    );

    if (!cell) return null;

    return {
      row: Number(cell.dataset.row),
      col: Number(cell.dataset.col),
    };
  };

  /**
   * Starts a selection when the player presses a grid cell.
   */
  const beginSelection = (
    event: React.PointerEvent<HTMLButtonElement>,
  ) => {
    if (checking || allFound) return;

    const position = cellFromTarget(event.target);

    if (!position) return;

    event.preventDefault();

    pointerId.current = event.pointerId;

    event.currentTarget.setPointerCapture(event.pointerId);

    setDragging(true);
    setSelectionStart(position);
    setSelectionEnd(position);
    setFeedback(null);
  };

  /**
   * Updates the selection endpoint while the player drags.
   *
   * elementFromPoint is used because pointer capture keeps
   * subsequent pointer events attached to the starting button.
   */
  const moveSelection = (
    event: React.PointerEvent<HTMLButtonElement>,
  ) => {
    if (
      !dragging ||
      pointerId.current !== event.pointerId
    ) {
      return;
    }

    const element = document.elementFromPoint(
      event.clientX,
      event.clientY,
    );

    const position = cellFromTarget(element);

    if (position) {
      setSelectionEnd(position);
    }
  };

  /* ==========================================================
     WORD SELECTION VALIDATION
     ========================================================== */

  /**
   * Validates a completed selection with the backend.
   *
   * Correct selections are added to the found-word list.
   * Incorrect selections receive temporary red highlighting.
   *
   * Validation does not consume a puzzle play or token.
   */
  const finishSelection = async (
    event: React.PointerEvent<HTMLButtonElement>,
  ) => {
    if (
      !dragging ||
      !selectionStart ||
      !puzzle ||
      pointerId.current !== event.pointerId
    ) {
      return;
    }

    const position =
      cellFromTarget(
        document.elementFromPoint(
          event.clientX,
          event.clientY,
        ),
      ) ?? selectionEnd;

    setDragging(false);
    pointerId.current = null;

    if (!position) return;

    setSelectionEnd(position);

    const path = getLine(selectionStart, position);

    if (path.length < 2) {
      setSelectionStart(null);
      setSelectionEnd(null);
      return;
    }

    setChecking(true);

    try {
      const result = await validateSelection(
        puzzle.id,
        selectionStart,
        position,
      );

      const correct = resultIsCorrect(
        result as Record<string, unknown>,
      );

      const word = String(
        result.word ?? "",
      ).toUpperCase();

      const cellKeys = path.map(keyOf);

      if (correct && word) {
        const alreadyFound = found.some(
          (item) => item.word === word,
        );

        if (!alreadyFound) {
          setFound((current) => [
            ...current,
            {
              word,
              cells: cellKeys,
            },
          ]);
        }

        /**
         * The backend has already saved this discovery.
         * Use its counts to update the local resume indicator.
         * Duplicate selections never increase the count twice.
         */
        setActiveProgress((current) => {
          if (!current) return current;

          const wordsFound =
            typeof result.words_found === "number"
              ? result.words_found
              : current.words_found + (alreadyFound ? 0 : 1);

          const totalWords =
            typeof result.total_words === "number"
              ? result.total_words
              : current.total_words;

          if (
            result.status === "completed" ||
            wordsFound >= totalWords
          ) {
            return null;
          }

          return {
            ...current,
            words_found: wordsFound,
            total_words: totalWords,
          };
        });

        setFeedback({
          kind: "success",
          text: alreadyFound
            ? `${word} is already found!`
            : `Great find! ${word}`,
          cells: cellKeys,
        });
      } else {
        setFeedback({
          kind: "error",
          text:
            result.message ||
            "Not quite — try another line.",
          cells: cellKeys,
        });
      }
    } catch (err) {
      setFeedback({
        kind: "error",
        text:
          err instanceof Error
            ? err.message
            : "Could not check that selection.",
        cells: path.map(keyOf),
      });
    } finally {
      setChecking(false);

      window.setTimeout(() => {
        setFeedback(null);
      }, 1100);

      setSelectionStart(null);
      setSelectionEnd(null);
    }
  };

  /* ==========================================================
     DISPLAY HELPERS
     ========================================================== */

  /**
   * Formats elapsed seconds into MM:SS.
   */
  const formatTime = (seconds: number) =>
    `${Math.floor(seconds / 60)
      .toString()
      .padStart(2, "0")}:${(seconds % 60)
        .toString()
        .padStart(2, "0")}`;

  /* ==========================================================
     APPLICATION USER INTERFACE
     ========================================================== */

  return (
    <div className="app-shell">
      {/* ======================================================
          TOP NAVIGATION
          ====================================================== */}

      <header className="topbar">
        <button
          className="brand"
          onClick={() => {
            closeMeaningPopup();
            setScreen("home");
            setError("");
          }}
          aria-label="WordQuest home"
        >
          <span className="brand-mark">
            <Compass size={22} strokeWidth={2.6} />
          </span>

          <span>
            word<span className="brand-accent">quest</span>
          </span>
        </button>

        <div className="topbar-right">
          <span
            className={`api-status ${apiOnline === true
              ? "online"
              : apiOnline === false
                ? "offline"
                : ""
              }`}
          >
            <span className="status-dot" />

           
          </span>

          {currentUser && deviceLinked === true && (
            <button
              className="wallet-chip"
              type="button"
              title="Open your token wallet"
              onClick={() => setScreen("account")}
            >
              <span className="wallet-chip-icon">◆</span>
              <span>
                {walletLoading && !wallet
                  ? "..."
                  : wallet
                    ? `${wallet.balance} tokens`
                    : "Wallet"}
              </span>
            </button>
          )}

          <button
            className="auth-trigger"
            type="button"
            onClick={() => {
              if (currentUser) {
                // Signed-in players can open their personal account screen.
                setScreen("account");
                setError("");
              } else {
                // Guests continue to use the existing sign-in modal.
                setAuthModalOpen(true);
              }
            }}
          >
            {currentUser
              ? currentUser.displayName ||
                currentUser.email ||
                currentUser.phoneNumber ||
                "My account"
              : "Account / Sign in"}
          </button>

          {/* Compact light/dark theme switch. */}
          <button
            className="icon-button theme-toggle"
            type="button"
            title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            aria-pressed={theme === "dark"}
            onClick={() =>
              setTheme((current) => current === "dark" ? "light" : "dark")
            }
          >
            {theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}
          </button>

          <button
            className="icon-button"
            title="How to play"
            onClick={() =>
              window.alert(
                "Choose a topic and difficulty. Drag across letters in a straight horizontal, vertical or diagonal line to find each word. You can drag forwards or backwards. Hover over any word to preview its meaning, or click it to read more.",
              )
            }
          >
            <CircleHelp size={19} />
          </button>
        </div>
      </header>

      {/* ======================================================
          HOME SCREEN
          ====================================================== */}

      {screen === "home" ? (
        <main className="home-main">
          {/* HERO SECTION */}

          <section className="hero">
            <div className="hero-copy">
              <div className="eyebrow">
                <Sparkles size={14} />
                YOUR NEXT DISCOVERY STARTS HERE
              </div>

              <h1>
                Find the words.
                <br />
                <span>Unlock the world.</span>
              </h1>

              <p className="hero-description">
                A little curiosity goes a long way. Choose a topic,
                tune your challenge, and see how many hidden words
                you can uncover.
              </p>

              <div className="hero-points">
                <span>
                  <Check size={15} /> Play at your pace
                </span>

                <span>
                  <Check size={15} /> Learn as you search
                </span>
              </div>
            </div>

            {/* Decorative word-search illustration. */}

            <div className="hero-art" aria-hidden="true">
              <div className="orbit orbit-one" />
              <div className="orbit orbit-two" />

              <div className="floating-tile tile-a">W</div>
              <div className="floating-tile tile-b">Q</div>
              <div className="floating-tile tile-c">✦</div>

              <div className="mini-board">
                {[
                  "W O R D Q U E S",
                  "A P L A N E T X",
                  "N A T U R E Y Z",
                  "S C I E N C E A",
                  "T E C H N O L O",
                  "G A M E S P L A Y",
                  "C U R I O U S !",
                  "L E A R N I N G",
                ].map((line, i) => (
                  <div className="mini-row" key={i}>
                    {line.split(" ").map((letter, j) => (
                      <span key={j}>{letter}</span>
                    ))}
                  </div>
                ))}
              </div>

              <div className="art-label">
                <span className="art-label-dot" />
                READY, SET, SEARCH
              </div>
            </div>
          </section>

          {/* RESUME SAVED PUZZLE */}

          {activeProgress && !activeProgress.completed && (
            <section className="resume-panel">
              <div className="resume-panel-copy">
                <span className="step-label">YOUR QUEST IS WAITING</span>
                <h2>Continue your unfinished puzzle</h2>
                <p>
                  {activeProgress.puzzle.title || "Your saved word search"}
                  {" · "}
                  {activeProgress.words_found} of{" "}
                  {activeProgress.total_words} words found
                </p>
                <div className="resume-progress-track">
                  <div
                    style={{
                      width: `${
                        activeProgress.total_words > 0
                          ? Math.min(
                              100,
                              (activeProgress.words_found /
                                activeProgress.total_words) * 100,
                            )
                          : 0
                      }%`,
                    }}
                  />
                </div>
                <small>
                  Complete this puzzle before starting another one.
                  Your progress is saved automatically.
                </small>
              </div>

              <button
                className="primary-button"
                type="button"
                onClick={resumeGame}
                disabled={loading || !progressCheckComplete}
              >
                {loading ? (
                  <>
                    <LoaderCircle className="spin" size={18} />
                    Loading puzzle…
                  </>
                ) : (
                  <>
                    Continue puzzle
                    <ArrowRight size={18} />
                  </>
                )}
              </button>
            </section>
          )}

          {guestReady && !progressCheckComplete && (
            <div className="progress-check-message">
              <LoaderCircle className="spin" size={16} />
              Checking for an unfinished puzzle…
            </div>
          )}

          {progressCheckError && (
            <div className="error-banner">
              <X size={17} />
              <span>
                Could not check saved progress: {progressCheckError}
                {" "}Starting a new puzzle is disabled until this check succeeds.
              </span>
              <button
                type="button"
                className="secondary-button"
                disabled={loading}
                onClick={async () => {
                  setLoading(true);
                  setProgressCheckComplete(false);
                  setProgressCheckError("");

                  try {
                    // This is a read-only lookup. It never creates a puzzle
                    // or deducts free plays, tokens or access-code credits.
                    const savedProgress = await getActivePuzzleProgress();
                    setActiveProgress(savedProgress);
                    setProgressCheckComplete(true);
                  } catch (err) {
                    setProgressCheckError(
                      err instanceof Error
                        ? err.message
                        : "Could not check for an unfinished puzzle.",
                    );
                  } finally {
                    setLoading(false);
                  }
                }}
              >
                <RefreshCw size={15} />
                Retry check
              </button>
            </div>
          )}

          {/* PUZZLE SETUP */}

          <section className="setup-panel">
            <div className="section-heading">
              <div>
                <span className="step-label">
                  01 / MAKE IT YOURS
                </span>

                <h2>Choose your quest</h2>
              </div>

              <span className="setup-note">
                <BookOpen size={16} />
                Every puzzle is a new discovery
              </span>
            </div>

            {/* CATEGORY SELECTION */}

            <div className="choice-heading">
              <span>Pick an interest</span>
              <small>Choose your favourite topic</small>
            </div>

            <div className="category-grid">
              {visibleCategories.map((category, index) => (
                <button
                  key={String(category.id)}
                  className={`category-card ${String(categoryId) === String(category.id)
                    ? "selected"
                    : ""
                    }`}
                  onClick={() =>
                    setCategoryId(String(category.id))
                  }
                  disabled={loadingCategories}
                >
                  <span
                    className={`category-icon category-${index % 5}`}
                  >
                    {["⚛", "⌘", "🌱", "🏅", "🌿"][index % 5]}
                  </span>

                  <span className="category-name">
                    {category.name}
                  </span>

                  <span className="category-description">
                    {category.description ||
                      "Explore this topic"}
                  </span>

                  {String(categoryId) === String(category.id) && (
                    <span className="selected-check">
                      <Check size={13} />
                    </span>
                  )}
                </button>
              ))}

              {loadingCategories && (
                <div className="loading-inline">
                  <LoaderCircle className="spin" size={17} />
                  Loading topics…
                </div>
              )}
            </div>

            {categories.length > 3 && (
              <button
                className="category-expand-button"
                type="button"
                aria-expanded={showAllCategories}
                onClick={() =>
                  setShowAllCategories((current) => !current)
                }
              >
                {showAllCategories
                  ? "Show fewer categories"
                  : `View all ${categories.length} categories`}
                <span aria-hidden="true">
                  {showAllCategories ? "−" : "+"}
                </span>
              </button>
            )}

            {/* DIFFICULTY SELECTION */}

            <div className="choice-heading difficulty-heading">
              <span>Set your difficulty</span>
              <small>There is no wrong place to start</small>
            </div>

            <div className="difficulty-grid">
              {difficulties.map((item) => (
                <button
                  key={item.id}
                  className={`difficulty-card ${difficulty === item.id ? "selected" : ""
                    }`}
                  onClick={() => setDifficulty(item.id)}
                >
                  <span className="difficulty-top">
                    <span>{item.label}</span>
                    <span className="grid-size">
                      {item.size}
                    </span>
                  </span>

                  <span className="difficulty-description">
                    {item.description}
                  </span>

                  <span className="difficulty-indicator">
                    {difficulty === item.id ? (
                      <Check size={13} />
                    ) : (
                      <span />
                    )}
                  </span>
                </button>
              ))}
            </div>

            {/* FREE PLAY STATUS */}

                        {/* FREE PLAY AND PURCHASED TOKEN STATUS */}
            <div className="free-play-status">
              <div className="free-play-icon">
                <Flame size={18} />
              </div>

              <div className="free-play-copy">
                {/* Free plays are tracked independently by the backend. */}
                <strong>Your free puzzle plays</strong>

                {guestReady &&
                  freePlaysRemaining !== null ? (
                  <>
                    <span>
                      {freePlaysRemaining > 0
                        ? `${freePlaysRemaining} free ${
                            freePlaysRemaining === 1 ? "play" : "plays"
                          } remaining on this device`
                        : "Your free plays have been used."}
                    </span>

                    {/* Show the authenticated player's actual wallet balance. */}
                    {currentUser && deviceLinked === true && (
                      <div className="free-play-wallet">
                        <strong>Your purchased puzzle tokens </strong>

                        {wallet ? (
                          <>
                            <span>
                              {wallet.balance}{" "}
                              {wallet.balance === 1 ? "token" : "tokens"}{" "}
                              available · {wallet.puzzle_equivalent} additional{" "}
                              {wallet.puzzle_equivalent === 1
                                ? "puzzle play"
                                : "puzzle plays"}
                            </span>
                          </>
                        ) : (
                          <span>
                            {walletLoading
                              ? "Loading your wallet balance…"
                              : "Your wallet balance is currently unavailable. Open your account to check it."}
                          </span>
                        )}

                        <div className="free-play-wallet-actions">
                          <button
                            className="free-play-auth-button"
                            type="button"
                            onClick={() => setScreen("account")}
                          >
                            Top up tokens
                          </button>

                          <button
                            className="free-play-auth-button"
                            type="button"
                            onClick={() => setAuthModalOpen(true)}
                          >
                            Redeem access code
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Explain the next step when free plays are exhausted. */}
                    {freePlaysRemaining === 0 && (
                      currentUser ? (
                        deviceLinked === true ? (
                          <span>
                            Your account is connected. Use your wallet or
                            redeem an access code to continue playing.
                          </span>
                        ) : (
                          <>
                            <span>
                              You are signed in, but this device still needs to
                              be connected to your account.
                            </span>

                            <button
                              className="free-play-auth-button"
                              type="button"
                              onClick={() => setAuthModalOpen(true)}
                            >
                              Connect this device
                            </button>
                          </>
                        )
                      ) : (
                        <>
                          <span>
                            Sign in is required before using purchased puzzle
                            tokens or redeeming an access code.
                          </span>

                          <button
                            className="free-play-auth-button"
                            type="button"
                            onClick={() => setAuthModalOpen(true)}
                          >
                            Sign in / Register to continue
                          </button>
                        </>
                      )
                    )}
                  </>
                ) : guestError ? (
                  <span className="free-play-error">
                    Device registration failed. Please refresh the page.
                  </span>
                ) : (
                  <span>
                    <LoaderCircle className="spin" size={13} />{" "}
                    Preparing your guest session…
                  </span>
                )}
              </div>
            </div>

            {/* ERROR DISPLAY */}

            {(error || guestError) && (
              <div className="error-banner">
                <X size={17} />
                <span>{error || guestError}</span>
              </div>
            )}

            {/* START PUZZLE */}

            <div className="start-row">
              <div className="start-hint">
                <Flame size={17} />
                <span>Curiosity looks good on you.</span>
              </div>

              <button
                className="primary-button"
                onClick={() => void startGame()}
                disabled={
                  loading ||
                  loadingCategories ||
                  apiOnline !== true ||
                  !selectedCategory ||
                  !guestReady ||
                  !progressCheckComplete ||
                  !!activeProgress ||
                  !!progressCheckError
                }
              >
                {loading ? (
                  <>
                    <LoaderCircle
                      className="spin"
                      size={18}
                    />
                    Creating puzzle…
                  </>
                ) : !guestReady ? (
                  <>
                    <LoaderCircle
                      className="spin"
                      size={18}
                    />
                    Preparing session…
                  </>
                ) : activeProgress ? (
                  "Complete your current puzzle first"
                ) : !progressCheckComplete ? (
                  "Checking saved progress…"
                ) : (
                  <>
                    Start my quest
                    <ArrowRight size={18} />
                  </>
                )}
              </button>
            </div>
          </section>

          <footer className="footer">
            <span>© 2026 WordQuest</span>
            <span>Made for curious minds, everywhere.</span>
          </footer>
        </main>
      ) : screen === "account" ? (
        /* ====================================================
           PERSONAL ACCOUNT SCREEN
           ==================================================== */

        <main className="account-main">
          <section className="account-panel">
            <button
              className="back-button"
              type="button"
              onClick={() => {
                setScreen("home");
                setError("");
              }}
            >
              <ArrowLeft size={17} />
              Back to WordQuest
            </button>

            <div className="account-heading">
              <span className="account-icon">
                <Compass size={27} />
              </span>

              <div>
                <p className="account-eyebrow">YOUR WORDQUEST ACCOUNT</p>
                <h1>Welcome back!</h1>
                <p>Manage your account and puzzle access.</p>
              </div>
            </div>

            <div className="account-details">
              <h2>Account details</h2>

              <div className="account-detail-row">
                <span>Name</span>
                <strong>
                  {currentUser?.displayName || "WordQuest player"}
                </strong>
              </div>

              <div className="account-detail-row">
                <span>Email</span>
                <strong>
                  {currentUser?.email || "Not provided"}
                </strong>
              </div>

              <div className="account-detail-row">
                <span>Phone</span>
                <strong>
                  {currentUser?.phoneNumber || "Not provided"}
                </strong>
              </div>

              <div className="account-detail-row">
                <span>Account status</span>
                <strong className="account-status-active">
                  Signed in
                </strong>
              </div>
            </div>

            <div className="account-details">
              <h2>Device and puzzle access</h2>

              <div className="account-detail-row">
                <span>Device connection</span>
                <strong>
                  {deviceLinked === true
                    ? "Successfully linked"
                    : deviceLinked === false
                      ? "Not linked"
                      : "Checking connection..."}
                </strong>
              </div>

              <div className="account-detail-row">
                <span>Free puzzles remaining</span>
                <strong>
                  {freePlaysRemaining === null
                    ? "Checking..."
                    : freePlaysRemaining}
                </strong>
              </div>

              <button
                className="account-action-button"
                type="button"
                onClick={() => setAuthModalOpen(true)}
              >
                Have an access code? Redeem or manage it
                <ArrowRight size={17} />
              </button>
            </div>

            <div className="account-details wallet-details">
              <h2>My token wallet</h2>

              {deviceLinked === true ? (
                <>
                  <div className="wallet-balance-row">
                    <div>
                      <span className="wallet-label">Available tokens</span>
                      <strong className="wallet-main-balance">
                        {walletLoading && !wallet
                          ? "Loading..."
                          : wallet
                            ? wallet.balance
                            : "—"}
                      </strong>
                    </div>

                    <span className="wallet-token-symbol">◆</span>
                  </div>

                  <div className="account-detail-row">
                    <span>Remaining puzzle credits</span>
                    <strong>
                      {wallet
                        ? wallet.puzzle_credits_remaining
                        : "—"}
                    </strong>
                  </div>

                  <div className="account-detail-row">
                    <span>Total available puzzle plays</span>
                    <strong>
                      {wallet
                        ? wallet.puzzle_equivalent
                        : "—"}
                    </strong>
                  </div>

                  <div className="account-detail-row">
                    <span>Puzzles per token</span>
                    <strong>
                      {wallet
                        ? wallet.puzzles_per_token
                        : "—"}
                    </strong>
                  </div>

                  {walletError && (
                    <div className="wallet-error" role="alert">
                      {walletError}
                    </div>
                  )}

                  <button
                    className="account-action-button wallet-refresh-button"
                    type="button"
                    onClick={() => void refreshWallet()}
                    disabled={walletLoading}
                  >
                    <span>
                      {walletLoading
                        ? "Refreshing wallet..."
                        : walletError
                          ? "Retry wallet connection"
                          : "Refresh wallet balance"}
                    </span>
                    <RefreshCw
                      size={16}
                      className={walletLoading ? "spin" : ""}
                    />
                  </button>

                  <p className="wallet-note">
                    Your wallet is updated securely from WordQuest.
                    Puzzle usage is charged when a puzzle starts.
                  </p>
                </>
              ) : (
                <p className="wallet-note">
                  Connect this device to your WordQuest account to
                  access your token wallet.
                </p>
              )}
            </div>

            {/* TOKEN PURCHASE PANEL
                Uses the existing Firebase account and device-linking flow. */}
            <TokenPurchasePanel
              user={currentUser}
              deviceLinked={deviceLinked}
              onSignIn={() => setAuthModalOpen(true)}
            />

            <TokenVoucherPanel
              user={currentUser}
              onSignIn={() => setAuthModalOpen(true)}
              onWalletRefresh={refreshWallet}
            />

            {/* SHARED WALLET PANEL
                Lets the signed-in account create and manage reusable
                Shared Wallet invitation codes. */}
            <SharedWalletPanel
              user={currentUser}
              onSignIn={() => setAuthModalOpen(true)}
            />

            {error && (
              <div className="account-error" role="alert">
                {error}
              </div>
            )}

            <div className="account-actions">
              <button
                className="account-play-button"
                type="button"
                onClick={() => {
                  setScreen("home");
                  setError("");
                }}
              >
                Continue playing
                <ArrowRight size={17} />
              </button>

              <button
                className="account-signout-button"
                type="button"
                onClick={() => {
                  // Sign out of Firebase only. Preserve the guest device
                  // token and its existing free-play history.
                  void signOut(auth)
                    .then(() => {
                      setScreen("home");
                      setError("");
                    })
                    .catch((err: unknown) => {
                      setError(
                        err instanceof Error
                          ? err.message
                          : "Could not sign out. Please try again.",
                      );
                    });
                }}
              >
                Sign out
              </button>
            </div>
          </section>

          <footer className="footer">
            <span>© 2026 WordQuest</span>
            <span>Made for curious minds, everywhere.</span>
          </footer>
        </main>
      ) : (
        /* ====================================================
           GAME SCREEN
           ==================================================== */

        <main className="game-main">
          {/* GAME TOOLBAR */}

          <div className="game-toolbar">
            <button
              className="back-button"
              onClick={() => {
                closeMeaningPopup();
                setScreen("home");
              }}
            >
              <ArrowLeft size={17} />
              Change quest
            </button>

            <div className="game-meta">
              <span>
                {selectedCategory?.name ?? "WordQuest"}
              </span>

              <span className="meta-dot">·</span>

              <span>
                {difficulty.charAt(0).toUpperCase() +
                  difficulty.slice(1)}
              </span>
            </div>

            <div className="game-toolbar-right">
              {currentUser && deviceLinked === true && (
                <button
                  className="game-wallet"
                  type="button"
                  title="View your token wallet"
                  onClick={() => setScreen("account")}
                >
                  <span>◆</span>
                  {walletLoading && !wallet
                    ? "..."
                    : wallet
                      ? `${wallet.balance} tokens`
                      : "Wallet"}
                </button>
              )}

              <div className="timer">
                <Clock3 size={16} />
                {formatTime(elapsed)}
              </div>
            </div>
          </div>

          {/* GAME HEADING AND PROGRESS */}

          <section className="game-heading">
            <div>
              <span className="step-label">
                YOUR WORD ADVENTURE
              </span>

              <h1>
                {puzzle?.title ||
                  `${selectedCategory?.name ?? "Word"} Search`}
              </h1>

              <p>
                Find each word hidden in the letter grid. Drag in a
                straight line — any direction!
              </p>
            </div>

            <div className="progress-card">
              <div className="progress-top">
                <span>Quest progress</span>

                <strong>
                  {found.length}/
                  {puzzle?.word_list.length ?? 0}
                </strong>
              </div>

              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${progress}%` }}
                />
              </div>

              <small>{progress}% completed</small>
            </div>
          </section>

          {/* MAIN GAME LAYOUT */}

          <div className="game-layout">
            {/* LETTER GRID */}

            <section className="board-card">
              <div className="board-header">
                <div>
                  <Grid3X3 size={17} />
                  <strong>Find the hidden words</strong>
                </div>

                <span>DRAG TO SELECT</span>
              </div>

              {puzzle && (
                <div className="grid-wrap">
                  <div
                    className={`letter-grid ${gridSize > 12 ? "large-grid" : ""
                      }`}
                    ref={gridRef}
                    style={{
                      gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`,
                    }}
                  >
                    {puzzle.grid.flatMap(
                      (row, rowIndex) =>
                        row.map((letter, colIndex) => {
                          const pos = {
                            row: rowIndex,
                            col: colIndex,
                          };

                          const key = keyOf(pos);

                          const inPreview =
                            previewCells.includes(key);

                          const inFeedback =
                            feedbackCells.has(key);

                          const foundHere = foundSet.has(key);

                          const stateClass = foundHere
                            ? "found-cell"
                            : inFeedback
                              ? feedback?.kind === "success"
                                ? "correct-cell"
                                : "wrong-cell"
                              : inPreview
                                ? "preview-cell"
                                : "";

                          return (
                            <button
                              key={key}
                              type="button"
                              className={`grid-cell ${stateClass}`}
                              data-row={rowIndex}
                              data-col={colIndex}
                              onPointerDown={beginSelection}
                              onPointerMove={moveSelection}
                              onPointerUp={finishSelection}
                              onPointerCancel={() => {
                                setDragging(false);
                                setSelectionStart(null);
                                setSelectionEnd(null);
                                pointerId.current = null;
                              }}
                              disabled={checking || allFound}
                              aria-label={`Row ${rowIndex + 1
                                }, column ${colIndex + 1
                                }, ${letter}`}
                            >
                              {String(letter).toUpperCase()}
                            </button>
                          );
                        }),
                    )}
                  </div>
                </div>
              )}

              {/* GRID LEGEND */}

              <div className="board-legend">
                <span>
                  <i className="legend-dot legend-found" />
                  Found
                </span>

                <span>
                  <i className="legend-dot legend-preview" />
                  Selecting
                </span>

                <span>
                  <i className="legend-dot legend-wrong" />
                  Try again
                </span>
              </div>

              {/* VALIDATION FEEDBACK */}

              {feedback && (
                <div
                  className={`feedback-message ${feedback.kind}`}
                >
                  <span>
                    {feedback.kind === "success" ? (
                      <Check size={16} />
                    ) : (
                      <X size={16} />
                    )}
                  </span>

                  {feedback.text}
                </div>
              )}

              {checking && (
                <div className="checking-message">
                  <LoaderCircle className="spin" size={15} />
                  Checking your word…
                </div>
              )}

              {/* COMPLETION MESSAGE */}

              {allFound && (
                <div className="complete-banner">
                  <Trophy size={22} />

                  <div>
                    <strong>Quest complete!</strong>

                    <span>
                      You found every word in{" "}
                      {formatTime(elapsed)}.
                    </span>
                  </div>

                  <button
                    onClick={() => {
                      setDraftCategoryId(categoryId);
                      setDraftDifficulty(difficulty);
                      setNewPuzzleModalOpen(true);
                    }}
                    disabled={loading || loadingCategories}
                  >
                    <RefreshCw size={15} />
                    Play again
                  </button>
                </div>
              )}
            </section>

            {/* WORD LIST */}

            <aside className="word-card">
              <div className="word-card-heading">
                <div>
                  <Search size={17} />
                  <strong>Words to find</strong>
                </div>

                <span>
                  {found.length} of{" "}
                  {puzzle?.word_list.length ?? 0}
                </span>
              </div>

              <div className="word-progress">
                <div style={{ width: `${progress}%` }} />
              </div>

              <ul className="word-list">
                {puzzle?.word_list.map((word, index) => {
                  const normalisedWord = word
                    .trim()
                    .toUpperCase();

                  const isFound = found.some(
                    (item) => item.word === normalisedWord,
                  );

                  const isActive =
                    activeMeaningWord === normalisedWord;

                  return (
                    <WordMeaningButton
                      key={`${word}-${index}`}
                      word={normalisedWord}
                      index={index}
                      isFound={isFound}
                      isActive={isActive}
                      meaning={
                        vocabularyCache[normalisedWord]
                      }
                      loading={hoveredMeaningLoading}
                      onHover={() => {
                        handleWordHover(normalisedWord);
                      }}
                      onClick={() => {
                        handleWordMeaning(normalisedWord);
                      }}
                    />
                  );
                })}
              </ul>

              {/* WORD LIST TIP */}

              <div className="word-tip">
                <Sparkles size={16} />

                <p>
                  <strong>WordQuest tip</strong>

                  Words can run forwards, backwards, up, down,
                  or diagonally. Hover over a word to preview
                  its meaning, or click it to discover more!
                </p>
              </div>

              {/* NEW PUZZLE BUTTON */}

              <button
                className="secondary-button"
                onClick={() => {
                  setDraftCategoryId(categoryId);
                  setDraftDifficulty(difficulty);
                  setNewPuzzleModalOpen(true);
                }}
                disabled={
                  loading ||
                  !guestReady ||
                  !allFound ||
                  !!activeProgress ||
                  loadingCategories
                }
                title={
                  !allFound
                    ? "Complete this puzzle before starting another."
                    : "Start a new puzzle"
                }
              >
                <RefreshCw size={15} />
                {allFound ? "New puzzle" : "Complete puzzle to unlock"}
              </button>
            </aside>
          </div>

          <footer className="footer game-footer">
            <span>© 2026 WordQuest</span>
            <span>Keep exploring. Keep learning.</span>
          </footer>
        </main>
      )}

      {/* ======================================================
          NEW PUZZLE CATEGORY AND DIFFICULTY MODAL
          ====================================================== */}

      {newPuzzleModalOpen && (
        <div
          className="new-puzzle-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !loading) {
              setNewPuzzleModalOpen(false);
            }
          }}
        >
          <section
            className="new-puzzle-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-puzzle-modal-title"
          >
            <button
              type="button"
              className="new-puzzle-modal-close"
              aria-label="Close new puzzle settings"
              disabled={loading}
              onClick={() => setNewPuzzleModalOpen(false)}
            >
              <X size={20} />
            </button>

            <div className="new-puzzle-modal-heading">
              <span className="new-puzzle-modal-eyebrow">
                YOUR NEXT WORD QUEST
              </span>
              <h2 id="new-puzzle-modal-title">
                Ready for a new challenge?
              </h2>
              <p>
                Choose a different topic, change the difficulty,
                or keep your current settings.
              </p>
            </div>

            <div className="new-puzzle-modal-section">
              <div className="new-puzzle-modal-section-heading">
                <strong>Choose a category</strong>
                <span>{categories.length} topics available</span>
              </div>

              <div className="new-puzzle-category-grid">
                {categories.map((category, index) => (
                  <button
                    key={String(category.id)}
                    type="button"
                    className={`category-card ${
                      draftCategoryId === String(category.id)
                        ? "selected"
                        : ""
                    }`}
                    disabled={loading}
                    aria-pressed={
                      draftCategoryId === String(category.id)
                    }
                    onClick={() =>
                      setDraftCategoryId(String(category.id))
                    }
                  >
                    <span
                      className={`category-icon category-${index % 5}`}
                    >
                      {["⚛", "⌘", "🌱", "🏅", "🌿"][index % 5]}
                    </span>
                    <span className="category-name">
                      {category.name}
                    </span>
                    <span className="category-description">
                      {category.description || "Explore this topic"}
                    </span>
                    {draftCategoryId === String(category.id) && (
                      <span className="selected-check">
                        <Check size={13} />
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div className="new-puzzle-modal-section">
              <div className="new-puzzle-modal-section-heading">
                <strong>Choose your difficulty</strong>
                <span>Change the challenge level</span>
              </div>

              <div className="difficulty-grid">
                {difficulties.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`difficulty-card ${
                      draftDifficulty === item.id ? "selected" : ""
                    }`}
                    disabled={loading}
                    aria-pressed={draftDifficulty === item.id}
                    onClick={() => setDraftDifficulty(item.id)}
                  >
                    <span className="difficulty-top">
                      <span>{item.label}</span>
                      <span className="grid-size">{item.size}</span>
                    </span>
                    <span className="difficulty-description">
                      {item.description}
                    </span>
                    <span className="difficulty-indicator">
                      {draftDifficulty === item.id ? (
                        <Check size={13} />
                      ) : (
                        <span />
                      )}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="new-puzzle-modal-actions">
              <button
                type="button"
                className="new-puzzle-modal-cancel"
                disabled={loading}
                onClick={() => setNewPuzzleModalOpen(false)}
              >
                Cancel
              </button>

              <button
                type="button"
                className="new-puzzle-modal-create"
                disabled={
                  loading ||
                  !guestReady ||
                  !progressCheckComplete ||
                  !categories.some(
                    (item) =>
                      String(item.id) === String(draftCategoryId),
                  )
                }
                onClick={() => {
                  const confirmedCategoryId = draftCategoryId;
                  const confirmedDifficulty = draftDifficulty;

                  // Commit the player's choices and create one new puzzle.
                  setCategoryId(confirmedCategoryId);
                  setDifficulty(confirmedDifficulty);
                  setNewPuzzleModalOpen(false);

                  void startGame(
                    confirmedCategoryId,
                    confirmedDifficulty,
                  );
                }}
              >
                {loading ? (
                  <>
                    <LoaderCircle className="spin" size={17} />
                    Creating puzzle…
                  </>
                ) : (
                  <>
                    <Sparkles size={17} />
                    Create New Puzzle
                  </>
                )}
              </button>
            </div>
          </section>
        </div>
      )}

      {/* ======================================================
          ACCOUNT AND ACCESS-CODE MODAL
          ====================================================== */}

      {authModalOpen && (
        <AuthModal
          onClose={() => setAuthModalOpen(false)}
          onLinked={() => {
            void refreshDeviceStatus();
          }}
          onContinue={() => {
            // Close the account modal and return the player to WordQuest home.
            setAuthModalOpen(false);
            setScreen("home");
          }}
        />
      )}

      {/* ======================================================
          WORD MEANING MODAL
          ====================================================== */}

      {activeMeaningWord && (
        <WordMeaningModal
          word={activeMeaningWord}
          meaning={activeMeaning}
          loading={meaningLoading}
          error={meaningError}
          onClose={closeMeaningPopup}
        />
      )}

      {/* ======================================================
          COMPONENT STYLES
          ====================================================== */}

      <style>
        {`
          /* -----------------------------------------------
             MODAL ANIMATION
             ----------------------------------------------- */

          @keyframes meaningModalAppear {
            from {
              opacity: 0;
              transform: translateY(12px) scale(0.97);
            }

            to {
              opacity: 1;
              transform: translateY(0) scale(1);
            }
          }

          /* -----------------------------------------------
             WORD LIST BUTTON
             ----------------------------------------------- */

          .word-meaning-wrapper {
            position: relative;
            width: 100%;
          }

          .word-meaning-trigger {
            display: flex;
            align-items: center;
            gap: 9px;
            width: 100%;
            padding: 7px 5px;
            border: 0;
            background: transparent;
            color: inherit;
            font: inherit;
            text-align: left;
            cursor: pointer;
          }

          .word-meaning-trigger:hover {
            color: #5266e8;
          }

          .word-meaning-icon {
            margin-left: auto;
            opacity: 0.45;
            flex-shrink: 0;
          }

          .word-meaning-trigger:hover .word-meaning-icon {
            opacity: 1;
          }

          .word-meaning-trigger:focus-visible {
            outline: 2px solid #5266e8;
            outline-offset: 2px;
            border-radius: 6px;
          }

          /* -----------------------------------------------
             HOVER MEANING PREVIEW
             ----------------------------------------------- */

          .word-hover-preview {
            position: absolute;
            z-index: 50;
            left: 8px;
            bottom: calc(100% + 7px);
            width: min(260px, 85vw);
            padding: 12px 14px;
            border-radius: 10px;
            background: #18243b;
            color: #ffffff;
            box-shadow: 0 8px 25px rgba(0, 0, 0, 0.2);
            display: flex;
            flex-direction: column;
            gap: 6px;
            font-size: 13px;
            line-height: 1.5;
            pointer-events: none;
            animation: meaningModalAppear 120ms ease-out;
          }

          .word-hover-preview strong {
            color: #ffffff;
            font-size: 14px;
          }

          .word-hover-preview small {
            color: #aebbe0;
            font-size: 11px;
          }

          .hover-loading {
            color: #d5def5;
          }

          /* -----------------------------------------------
             FULL-SCREEN MODAL BACKDROP
             ----------------------------------------------- */

          .meaning-modal-overlay {
            position: fixed;
            inset: 0;
            z-index: 1000;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
            background: rgba(12, 20, 38, 0.68);
            backdrop-filter: blur(5px);
          }

          /* -----------------------------------------------
             MEANING MODAL PANEL
             ----------------------------------------------- */

          .meaning-modal {
            position: relative;
            width: 100%;
            max-width: 460px;
            padding: 30px;
            border-radius: 20px;
            background: #ffffff;
            color: #18243b;
            box-shadow: 0 24px 80px rgba(0, 0, 0, 0.25);
            animation: meaningModalAppear 180ms ease-out;
          }

          .meaning-modal-close {
            position: absolute;
            top: 15px;
            right: 15px;
            width: 36px;
            height: 36px;
            border: 0;
            border-radius: 50%;
            background: #f1f4f9;
            color: #34415a;
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
          }

          .meaning-modal-label {
            display: flex;
            align-items: center;
            gap: 9px;
            margin-bottom: 18px;
            color: #64748b;
            font-size: 12px;
            font-weight: 700;
            letter-spacing: 1.2px;
          }

          .meaning-modal h2 {
            margin: 0 40px 12px 0;
            font-size: 30px;
            line-height: 1.2;
            font-weight: 800;
            overflow-wrap: anywhere;
          }

          .meaning-modal-divider {
            width: 48px;
            height: 4px;
            border-radius: 4px;
            background: #6d7df5;
            margin-bottom: 22px;
          }

          .meaning-loading {
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 15px 0;
            color: #64748b;
          }

          .meaning-definition {
            margin: 0;
            font-size: 16px;
            line-height: 1.8;
            color: #34415a;
          }

          .meaning-error,
          .meaning-unavailable {
            margin: 0;
            padding: 15px;
            border-radius: 12px;
            background: #f8fafc;
            color: #64748b;
            line-height: 1.7;
          }

          .meaning-clue {
            margin-top: 18px;
            padding: 13px 15px;
            border-radius: 12px;
            background: #f5f7ff;
            color: #58658a;
            font-size: 14px;
            line-height: 1.6;
          }

          .meaning-modal-confirm {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
            width: 100%;
            margin-top: 25px;
            padding: 13px 18px;
            border: 0;
            border-radius: 12px;
            background: #5266e8;
            color: #ffffff;
            font-size: 14px;
            font-weight: 700;
            cursor: pointer;
          }

          .meaning-modal-confirm:hover {
            background: #4055d5;
          }

          .meaning-modal-close:hover {
            background: #e4e9f3;
          }

          /* -----------------------------------------------
             FREE PLAY STATUS
             ----------------------------------------------- */

          .free-play-status {
            display: flex;
            align-items: center;
            gap: 12px;
            margin-top: 25px;
            padding: 14px 16px;
            border: 1px solid #e3e8fa;
            border-radius: 13px;
            background: #f7f8ff;
          }

          .free-play-icon {
            width: 38px;
            height: 38px;
            flex-shrink: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: 11px;
            background: #e9edff;
            color: #5266e8;
          }

          .free-play-copy {
            display: flex;
            flex-direction: column;
            gap: 4px;
            font-size: 13px;
          }

          .free-play-copy strong {
            color: #25324b;
            font-weight: 700;
          }

          .free-play-copy span {
            color: #68758d;
            line-height: 1.5;
          }

          .free-play-copy .free-play-error {
            color: #bd3434;
          }

          /* -----------------------------------------------
             MOBILE RESPONSIVENESS
             ----------------------------------------------- */

          @media (max-width: 480px) {
            .meaning-modal {
              padding: 24px;
            }

            /*
             * Touch devices do not have conventional hover.
             * Tapping a word opens its full meaning modal.
             */
            .word-hover-preview {
              display: none;
            }

            .free-play-status {
              align-items: flex-start;
            }
          }
        `}
      </style>
    </div>
  );
}
