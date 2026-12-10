import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft, ArrowRight, BookOpen, Check, CircleHelp, Clock3, Compass,
  Flame, Grid3X3, LoaderCircle, RefreshCw, Search, Sparkles, Trophy, X,
} from "lucide-react";
import { generatePuzzle, getCategories, validateSelection } from "./api";
import type { Category, CellPosition, Difficulty, FoundWord, Puzzle } from "./types";

type Screen = "home" | "game";
type Feedback = { kind: "success" | "error"; text: string; cells: string[] } | null;

const fallbackCategories: Category[] = [
  { id: "science", name: "Science", description: "Discover the world around you" },
  { id: "technology", name: "Technology", description: "Explore ideas shaping tomorrow" },
  { id: "agriculture", name: "Agriculture", description: "From soil to sustainability" },
  { id: "sports", name: "Sports", description: "Find the language of the game" },
  { id: "nature", name: "Nature", description: "Explore the living world" },
];

const difficulties: { id: Difficulty; label: string; description: string; size: string }[] = [
  { id: "easy", label: "Easy", description: "A relaxed warm-up", size: "8 × 8" },
  { id: "medium", label: "Medium", description: "A little more challenge", size: "12 × 12" },
  { id: "hard", label: "Hard", description: "For word explorers", size: "16 × 16" },
];

function keyOf(pos: CellPosition) { return `${pos.row}-${pos.col}`; }

function getLine(start: CellPosition, end: CellPosition): CellPosition[] {
  const rowDiff = end.row - start.row;
  const colDiff = end.col - start.col;
  const steps = Math.max(Math.abs(rowDiff), Math.abs(colDiff));
  if (steps === 0) return [start];
  const rowStep = rowDiff / steps;
  const colStep = colDiff / steps;
  // A valid word-search selection must be horizontal, vertical or diagonal.
  if (!Number.isInteger(rowStep) || !Number.isInteger(colStep)) return [];
  return Array.from({ length: steps + 1 }, (_, i) => ({
    row: start.row + rowStep * i,
    col: start.col + colStep * i,
  }));
}

function resultIsCorrect(result: Record<string, unknown>): boolean {
  return result.is_correct === true || result.correct === true || result.valid === true;
}

export default function App() {
  const [screen, setScreen] = useState<Screen>("home");
  const [categories, setCategories] = useState<Category[]>(fallbackCategories);
  const [categoryId, setCategoryId] = useState<number | string>(fallbackCategories[0].id);
  const [difficulty, setDifficulty] = useState<Difficulty>("easy");
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [error, setError] = useState("");
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [found, setFound] = useState<FoundWord[]>([]);
  const [selectionStart, setSelectionStart] = useState<CellPosition | null>(null);
  const [selectionEnd, setSelectionEnd] = useState<CellPosition | null>(null);
  const [dragging, setDragging] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [checking, setChecking] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const gridRef = useRef<HTMLDivElement>(null);
  const pointerId = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    getCategories()
      .then((items) => {
        if (!active) return;
        if (items.length) {
          setCategories(items);
          setCategoryId(items[0].id);
        }
        setApiOnline(true);
      })
      .catch((err: Error) => {
        if (!active) return;
        setApiOnline(false);
        setError(err.message);
      })
      .finally(() => active && setLoadingCategories(false));
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (screen !== "game" || !puzzle) return;
    const timer = window.setInterval(() => setElapsed((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [screen, puzzle]);

  const foundSet = useMemo(() => new Set(found.flatMap((item) => item.cells)), [found]);
  const previewCells = useMemo(
    () => selectionStart && selectionEnd ? getLine(selectionStart, selectionEnd).map(keyOf) : [],
    [selectionStart, selectionEnd],
  );
  const feedbackCells = useMemo(() => new Set(feedback?.cells ?? []), [feedback]);
  const progress = puzzle ? Math.round((found.length / puzzle.word_list.length) * 100) : 0;
  const allFound = !!puzzle && found.length >= puzzle.word_list.length;

  // 
  const startGame = useCallback(async () => {
    setLoading(true);
    setError("");
    setFound([]);
    setFeedback(null);
    setElapsed(0);
    setSelectionStart(null);
    setSelectionEnd(null);
    try {
      const nextPuzzle = await generatePuzzle(categoryId, difficulty);
      if (!nextPuzzle.grid?.length || !nextPuzzle.word_list?.length) {
        throw new Error("The API returned an incomplete puzzle. Check the backend response schema.");
      }
      setPuzzle(nextPuzzle);
      setScreen("game");
      setApiOnline(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create a puzzle.");
      setApiOnline(false);
    } finally {
      setLoading(false);
    }
  }, [categoryId, difficulty]);

  const cellFromTarget = (target: EventTarget | null): CellPosition | null => {
    if (!(target instanceof HTMLElement)) return null;
    const cell = target.closest<HTMLElement>("[data-row][data-col]");
    if (!cell) return null;
    return { row: Number(cell.dataset.row), col: Number(cell.dataset.col) };
  };

  const beginSelection = (event: React.PointerEvent<HTMLButtonElement>) => {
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

  const moveSelection = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragging || pointerId.current !== event.pointerId) return;
    const element = document.elementFromPoint(event.clientX, event.clientY);
    const position = cellFromTarget(element);
    if (position) setSelectionEnd(position);
  };

  const finishSelection = async (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragging || !selectionStart || !puzzle || pointerId.current !== event.pointerId) return;
    const position = cellFromTarget(document.elementFromPoint(event.clientX, event.clientY)) ?? selectionEnd;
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
      const result = await validateSelection(puzzle.id, selectionStart, position);
      const correct = resultIsCorrect(result as Record<string, unknown>);
      const word = String(result.word ?? "").toUpperCase();
      const cellKeys = path.map(keyOf);
      if (correct && word) {
        const alreadyFound = found.some((item) => item.word === word);
        if (!alreadyFound) setFound((current) => [...current, { word, cells: cellKeys }]);
        setFeedback({ kind: "success", text: alreadyFound ? `${word} is already found!` : `Great find! ${word}`, cells: cellKeys });
      } else {
        setFeedback({ kind: "error", text: result.message || "Not quite — try another line.", cells: cellKeys });
      }
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Could not check that selection.", cells: path.map(keyOf) });
    } finally {
      setChecking(false);
      window.setTimeout(() => setFeedback(null), 1100);
      setSelectionStart(null);
      setSelectionEnd(null);
    }
  };

  const formatTime = (seconds: number) =>
    `${Math.floor(seconds / 60).toString().padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;

  const selectedCategory = categories.find((item) => String(item.id) === String(categoryId));
  const gridSize = puzzle?.grid?.length ?? 8;

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={() => { setScreen("home"); setError(""); }} aria-label="WordQuest home">
          <span className="brand-mark"><Compass size={22} strokeWidth={2.6} /></span>
          <span>word<span className="brand-accent">quest</span></span>
        </button>
        <div className="topbar-right">
          <span className={`api-status ${apiOnline === true ? "online" : apiOnline === false ? "offline" : ""}`}>
            <span className="status-dot" /> {apiOnline === true ? "API connected" : apiOnline === false ? "API offline" : "Connecting"}
          </span>
          <button className="icon-button" title="How to play" onClick={() => window.alert("Choose a topic and difficulty. Drag across letters in a straight horizontal, vertical or diagonal line to find each word. You can drag forwards or backwards.")}>
            <CircleHelp size={19} />
          </button>
        </div>
      </header>

      {screen === "home" ? (
        <main className="home-main">
          <section className="hero">
            <div className="hero-copy">
              <div className="eyebrow"><Sparkles size={14} /> YOUR NEXT DISCOVERY STARTS HERE</div>
              <h1>Find the words.<br /><span>Unlock the world.</span></h1>
              <p className="hero-description">A little curiosity goes a long way. Choose a topic, tune your challenge, and see how many hidden words you can uncover.</p>
              <div className="hero-points">
                <span><Check size={15} /> Play at your pace</span>
                <span><Check size={15} /> Learn as you search</span>
              </div>
            </div>
            <div className="hero-art" aria-hidden="true">
              <div className="orbit orbit-one" /><div className="orbit orbit-two" />
              <div className="floating-tile tile-a">W</div><div className="floating-tile tile-b">Q</div>
              <div className="floating-tile tile-c">✦</div>
              <div className="mini-board">
                {["W O R D Q U E S", "A P L A N E T X", "N A T U R E Y Z", "S C I E N C E A", "T E C H N O L O", "G A M E S P L A Y", "C U R I O U S !", "L E A R N I N G"].map((line, i) => (
                  <div className="mini-row" key={i}>{line.split(" ").map((letter, j) => <span key={j}>{letter}</span>)}</div>
                ))}
              </div>
              <div className="art-label"><span className="art-label-dot" /> READY, SET, SEARCH</div>
            </div>
          </section>

          <section className="setup-panel">
            <div className="section-heading">
              <div><span className="step-label">01 / MAKE IT YOURS</span><h2>Choose your quest</h2></div>
              <span className="setup-note"><BookOpen size={16} /> Every puzzle is a new discovery</span>
            </div>
            <div className="choice-heading"><span>Pick an interest</span><small>Choose your favourite topic</small></div>
            <div className="category-grid">
              {categories.map((category, index) => (
                <button key={String(category.id)} className={`category-card ${String(categoryId) === String(category.id) ? "selected" : ""}`} onClick={() => setCategoryId(category.id)}>
                  <span className={`category-icon category-${index % 5}`}>{["⚛", "⌘", "🌱", "🏅", "🌿"][index % 5]}</span>
                  <span className="category-name">{category.name}</span>
                  <span className="category-description">{category.description || "Explore this topic"}</span>
                  {String(categoryId) === String(category.id) && <span className="selected-check"><Check size={13} /></span>}
                </button>
              ))}
              {loadingCategories && <div className="loading-inline"><LoaderCircle className="spin" size={17} /> Loading topics…</div>}
            </div>

            <div className="choice-heading difficulty-heading"><span>Set your difficulty</span><small>There is no wrong place to start</small></div>
            <div className="difficulty-grid">
              {difficulties.map((item) => (
                <button key={item.id} className={`difficulty-card ${difficulty === item.id ? "selected" : ""}`} onClick={() => setDifficulty(item.id)}>
                  <span className="difficulty-top"><span>{item.label}</span><span className="grid-size">{item.size}</span></span>
                  <span className="difficulty-description">{item.description}</span>
                  <span className="difficulty-indicator">{difficulty === item.id ? <Check size={13} /> : <span />}</span>
                </button>
              ))}
            </div>
            {error && <div className="error-banner"><X size={17} /><span>{error}</span></div>}
            <div className="start-row">
              <div className="start-hint"><Flame size={17} /><span>Curiosity looks good on you.</span></div>
              <button className="primary-button" onClick={startGame} disabled={loading || !selectedCategory}>
                {loading ? <><LoaderCircle className="spin" size={18} /> Creating puzzle…</> : <>Start my quest <ArrowRight size={18} /></>}
              </button>
            </div>
          </section>
          <footer className="footer"><span>© 2026 WordQuest</span><span>Made for curious minds, everywhere.</span></footer>
        </main>
      ) : (
        <main className="game-main">
          <div className="game-toolbar">
            <button className="back-button" onClick={() => setScreen("home")}><ArrowLeft size={17} /> Change quest</button>
            <div className="game-meta"><span>{selectedCategory?.name ?? "WordQuest"}</span><span className="meta-dot">·</span><span>{difficulty.charAt(0).toUpperCase() + difficulty.slice(1)}</span></div>
            <div className="timer"><Clock3 size={16} /> {formatTime(elapsed)}</div>
          </div>
          <section className="game-heading">
            <div><span className="step-label">YOUR WORD ADVENTURE</span><h1>{puzzle?.title || `${selectedCategory?.name ?? "Word"} Search`}</h1><p>Find each word hidden in the letter grid. Drag in a straight line — any direction!</p></div>
            <div className="progress-card"><div className="progress-top"><span>Quest progress</span><strong>{found.length}/{puzzle?.word_list.length ?? 0}</strong></div><div className="progress-track"><div className="progress-fill" style={{ width: `${progress}%` }} /></div><small>{progress}% completed</small></div>
          </section>
          <div className="game-layout">
            <section className="board-card">
              <div className="board-header"><div><Grid3X3 size={17} /><strong>Find the hidden words</strong></div><span>DRAG TO SELECT</span></div>
              {puzzle && (
                <div className="grid-wrap">
                  <div
                    className={`letter-grid ${gridSize > 12 ? "large-grid" : ""}`}
                    ref={gridRef}
                    style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }}
                  >
                    {puzzle.grid.flatMap((row, rowIndex) => row.map((letter, colIndex) => {
                      const pos = { row: rowIndex, col: colIndex };
                      const key = keyOf(pos);
                      const inPreview = previewCells.includes(key);
                      const inFeedback = feedbackCells.has(key);
                      const foundHere = foundSet.has(key);
                      const stateClass = foundHere ? "found-cell" : inFeedback ? (feedback?.kind === "success" ? "correct-cell" : "wrong-cell") : inPreview ? "preview-cell" : "";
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
                          onPointerCancel={() => { setDragging(false); setSelectionStart(null); setSelectionEnd(null); }}
                          disabled={checking || allFound}
                          aria-label={`Row ${rowIndex + 1}, column ${colIndex + 1}, ${letter}`}
                        >{String(letter).toUpperCase()}</button>
                      );
                    }))}
                  </div>
                </div>
              )}
              <div className="board-legend"><span><i className="legend-dot legend-found" /> Found</span><span><i className="legend-dot legend-preview" /> Selecting</span><span><i className="legend-dot legend-wrong" /> Try again</span></div>
              {feedback && <div className={`feedback-message ${feedback.kind}`}><span>{feedback.kind === "success" ? <Check size={16} /> : <X size={16} />}</span>{feedback.text}</div>}
              {checking && <div className="checking-message"><LoaderCircle className="spin" size={15} /> Checking your word…</div>}
              {allFound && <div className="complete-banner"><Trophy size={22} /><div><strong>Quest complete!</strong><span>You found every word in {formatTime(elapsed)}.</span></div><button onClick={startGame}><RefreshCw size={15} /> Play again</button></div>}
            </section>

            <aside className="word-card">
              <div className="word-card-heading"><div><Search size={17} /><strong>Words to find</strong></div><span>{found.length} of {puzzle?.word_list.length ?? 0}</span></div>
              <div className="word-progress"><div style={{ width: `${progress}%` }} /></div>
              <ul className="word-list">
                {puzzle?.word_list.map((word, index) => {
                  const isFound = found.some((item) => item.word === word.toUpperCase());
                  return <li key={`${word}-${index}`} className={isFound ? "word-found" : ""}><span className="word-check">{isFound ? <Check size={13} /> : index + 1}</span><span>{word}</span>{isFound && <span className="found-label">FOUND</span>}</li>;
                })}
              </ul>
              <div className="word-tip"><Sparkles size={16} /><p><strong>WordQuest tip</strong>Words can run forwards, backwards, up, down, or diagonally.</p></div>
              <button className="secondary-button" onClick={startGame} disabled={loading}><RefreshCw size={15} /> New puzzle</button>
            </aside>
          </div>
          <footer className="footer game-footer"><span>© 2026 WordQuest</span><span>Keep exploring. Keep learning.</span></footer>
        </main>
      )}
    </div>
  );
}