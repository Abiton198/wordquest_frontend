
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
  Trophy,
  X,
} from "lucide-react";

import {
  generatePuzzle,
  getCategories,
  getCategoryWords,
  validateSelection,
} from "./api";

import type { VocabularyWord } from "./api";

import type {
  Category,
  CellPosition,
  Difficulty,
  FoundWord,
  Puzzle,
} from "./types";

/* ============================================================
   TYPES AND INTERFACES
   ============================================================ */

type Screen = "home" | "game";

type Feedback = {
  kind: "success" | "error";
  text: string;
  cells: string[];
} | null;

/**
 * Props required by the reusable WordMeaningButton component.
 *
 * Each word-list item receives its own vocabulary entry and
 * callbacks from the main App component.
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
 * Fallback categories displayed if the category API is unavailable.
 *
 * These are presentation-only categories. They are not guaranteed
 * to have valid database IDs, so puzzle generation is disabled
 * until the backend successfully supplies real categories.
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
 * Difficulty options presented to the player.
 *
 * The grid dimensions correspond to the backend generator's
 * configured easy, medium, and hard puzzle settings.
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
 * WordMeaningButton
 *
 * Renders one word in the puzzle's word list.
 *
 * Features:
 * - Displays the word and its found status.
 * - Shows a small definition preview when hovered.
 * - Opens the full meaning modal when clicked.
 * - Displays a loading message while its meaning is retrieved.
 *
 * The component does not make API calls itself. The parent App
 * supplies the vocabulary entry and lookup callbacks.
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

  /**
   * Select the best available preview text.
   *
   * Definitions are preferred. If no definition exists, the
   * vocabulary clue is used as a useful alternative.
   */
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

        {/* 
          Hover preview.

          This appears above the selected word while the pointer
          is over the word-list item. It disappears when the pointer
          leaves the item.

          The preview is separate from the full meaning modal.
        */}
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
 * WordMeaningModal
 *
 * Displays the complete meaning of a selected word.
 *
 * Closing methods:
 * - Click the close icon.
 * - Click the backdrop.
 * - Click the Got it button.
 * - Press Escape (handled by the parent App).
 *
 * This component only handles presentation. Vocabulary retrieval
 * and error handling remain in the main App component.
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
          <p className="meaning-definition">
            {definition}
          </p>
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
            <strong>Clue:</strong> {clue}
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
 *
 * This allows the game to identify selected and found cells
 * without repeatedly comparing coordinate objects.
 */
function keyOf(pos: CellPosition): string {
  return `${pos.row}-${pos.col}`;
}

/**
 * Calculates every cell between two selected coordinates.
 *
 * Valid word-search selections must be horizontal, vertical,
 * or diagonal. Invalid slopes return an empty array.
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
 * Supports different correctness field names returned by the API.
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

  const [screen, setScreen] = useState<Screen>("home");

  const [categories, setCategories] =
    useState<Category[]>(fallbackCategories);

  const [categoryId, setCategoryId] = useState<string>(
    String(fallbackCategories[0].id),
  );

  const [difficulty, setDifficulty] =
    useState<Difficulty>("easy");

  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);

  const [loading, setLoading] = useState(false);
  const [loadingCategories, setLoadingCategories] =
    useState(true);

  const [error, setError] = useState("");

  const [apiOnline, setApiOnline] = useState<boolean | null>(
    null,
  );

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

  /**
   * The word currently displayed in the full meaning modal.
   */
  const [activeMeaningWord, setActiveMeaningWord] =
    useState<string | null>(null);

  /**
   * Indicates whether the full meaning modal is waiting for
   * a vocabulary lookup to finish.
   */
  const [meaningLoading, setMeaningLoading] = useState(false);

  /**
   * Error displayed inside the full meaning modal.
   */
  const [meaningError, setMeaningError] = useState("");

  /**
   * Indicates that a hover-triggered vocabulary lookup is active.
   *
   * This is separate from meaningLoading because hover previews
   * should not necessarily display the full modal's loading state.
   */
  const [hoveredMeaningLoading, setHoveredMeaningLoading] =
    useState(false);

  /**
   * Vocabulary cache.
   *
   * Each word is stored under its uppercase normalised form.
   * Once a category's vocabulary has been downloaded, its word
   * meanings can be displayed without repeatedly calling the API.
   */
  const [vocabularyCache, setVocabularyCache] = useState<
    Record<string, VocabularyWord>
  >({});

  /**
   * Tracks vocabulary requests currently in progress.
   *
   * This prevents multiple simultaneous hover or click events
   * from downloading the same category vocabulary repeatedly.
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
     INITIAL DATA LOADING
     ========================================================== */

  /**
   * Load available categories when the application starts.
   *
   * Successful responses replace the fallback categories with
   * real database categories.
   *
   * If the backend is unavailable, the fallback categories remain
   * visible, but puzzle generation is disabled.
   */
  useEffect(() => {
    let active = true;

    getCategories()
      .then((items) => {
        if (!active) return;

        if (items.length > 0) {
          setCategories(items);
          setCategoryId(String(items[0].id));
        }

        setApiOnline(true);
      })
      .catch((err: Error) => {
        if (!active) return;

        setApiOnline(false);
        setError(err.message);
      })
      .finally(() => {
        if (active) {
          setLoadingCategories(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  /* ==========================================================
     GAME TIMER
     ========================================================== */

  /**
   * Runs the game timer only while a puzzle is active.
   *
   * The interval is cleaned up when the player leaves the game
   * or when the component no longer has an active puzzle.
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
   * Closes the meaning modal when the player presses Escape.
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
   * Contains all cells already used by correctly found words.
   */
  const foundSet = useMemo(
    () => new Set(found.flatMap((item) => item.cells)),
    [found],
  );

  /**
   * Contains the cells currently highlighted during selection.
   */
  const previewCells = useMemo(
    () =>
      selectionStart && selectionEnd
        ? getLine(selectionStart, selectionEnd).map(keyOf)
        : [],
    [selectionStart, selectionEnd],
  );

  /**
   * Contains the cells highlighted by the most recent feedback.
   */
  const feedbackCells = useMemo(
    () => new Set(feedback?.cells ?? []),
    [feedback],
  );

  /**
   * Calculates the percentage of words found.
   */
  const progress = puzzle
    ? Math.round(
      (found.length / puzzle.word_list.length) * 100,
    )
    : 0;

  /**
   * Indicates whether all puzzle words have been found.
   */
  const allFound =
    !!puzzle && found.length >= puzzle.word_list.length;

  /**
   * Finds the category currently selected by the player.
   */
  const selectedCategory = categories.find(
    (item) => String(item.id) === String(categoryId),
  );

  /**
   * Uses the actual puzzle dimensions when available.
   */
  const gridSize = puzzle?.grid?.length ?? 8;

  /**
   * Finds the vocabulary record for the word currently displayed
   * in the full meaning modal.
   */
  const activeMeaning = activeMeaningWord
    ? vocabularyCache[activeMeaningWord]
    : undefined;

  /* ==========================================================
     VOCABULARY LOOKUP AND CACHING
     ========================================================== */

  /**
   * Loads category vocabulary into the local cache.
   *
   * The backend endpoint returns approved vocabulary assigned
   * to the selected category.
   *
   * A single shared request is used while a download is running.
   * Once completed, subsequent hover previews and clicks use
   * the local cache.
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
   * Makes sure a particular word is available in the vocabulary
   * cache before the player opens its meaning modal.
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
   * Opens or closes the full word meaning modal.
   *
   * The vocabulary lookup is performed only when the selected
   * word is not already cached.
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
   * Handles a hover-triggered lookup.
   *
   * Hover previews use the same vocabulary cache as the full
   * meaning modal, avoiding duplicate API calls.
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
   * Closes the meaning modal and clears its temporary error.
   */
  const closeMeaningPopup = useCallback(() => {
    setActiveMeaningWord(null);
    setMeaningError("");
    setMeaningLoading(false);
  }, []);

  /* ==========================================================
     START AND RESTART PUZZLE
     ========================================================== */

  /**
   * Starts a new puzzle using the selected category and difficulty.
   *
   * Existing game progress, selection feedback, modal state,
   * and vocabulary cache are reset before requesting the puzzle.
   *
   * Puzzle generation is blocked if the category API has not
   * successfully loaded real category records.
   */
  const startGame = useCallback(async () => {
    if (apiOnline !== true || !selectedCategory) {
      setError(
        "Please wait for the category service to connect before starting a puzzle.",
      );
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
      const nextPuzzle = await generatePuzzle(
        categoryId,
        difficulty,
      );

      if (
        !nextPuzzle.grid?.length ||
        !nextPuzzle.word_list?.length
      ) {
        throw new Error(
          "The API returned an incomplete puzzle. Check the backend response schema.",
        );
      }

      setPuzzle(nextPuzzle);
      setScreen("game");
      setApiOnline(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not create a puzzle.",
      );

      setApiOnline(false);
    } finally {
      setLoading(false);
    }
  }, [
    apiOnline,
    selectedCategory,
    categoryId,
    difficulty,
  ]);

  /* ==========================================================
     GRID POINTER HELPERS
     ========================================================== */

  /**
   * Finds the grid coordinate represented by an HTML element.
   *
   * The grid cells carry data-row and data-col attributes.
   * This helper extracts those values during pointer dragging.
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
   * elementFromPoint is necessary because pointer capture keeps
   * pointer events attached to the original starting button.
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
   * Validates a completed grid selection with the backend.
   *
   * Correct selections are added to the found-word list.
   * Incorrect selections receive temporary error highlighting.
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
   * Formats elapsed seconds into MM:SS for the game timer.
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

            {apiOnline === true
              ? "API connected"
              : apiOnline === false
                ? "API offline"
                : "Connecting"}
          </span>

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
              {categories.map((category, index) => (
                <button
                  key={String(category.id)}
                  className={`category-card ${String(categoryId) === String(category.id)
                      ? "selected"
                      : ""
                    }`}
                  onClick={() => setCategoryId(String(category.id))}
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

            {/* ERROR DISPLAY */}

            {error && (
              <div className="error-banner">
                <X size={17} />
                <span>{error}</span>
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
                onClick={startGame}
                disabled={
                  loading ||
                  loadingCategories ||
                  apiOnline !== true ||
                  !selectedCategory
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

            <div className="timer">
              <Clock3 size={16} />
              {formatTime(elapsed)}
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

                  <button onClick={startGame}>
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
                onClick={startGame}
                disabled={loading}
              >
                <RefreshCw size={15} />
                New puzzle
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
             MOBILE RESPONSIVENESS
             ----------------------------------------------- */

          @media (max-width: 480px) {
            .meaning-modal {
              padding: 24px;
            }

            /*
             * Touch devices do not have conventional hover.
             * Users can tap a word to open the full modal.
             */
            .word-hover-preview {
              display: none;
            }
          }
        `}
      </style>
    </div>
  );
}
