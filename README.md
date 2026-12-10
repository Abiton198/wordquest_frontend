# WordQuest — Milestone 2 frontend

Responsive React + TypeScript + Vite frontend for the WordQuest word-search game.

## Included

- Magazine-inspired WordQuest landing page and visual identity.
- Category and difficulty selection.
- Dynamic puzzle generation through the FastAPI backend.
- Responsive 8×8 / 12×12 / 16×16 grid based on the backend puzzle.
- Mouse, touch and stylus selection using Pointer Events.
- Straight-line selection in horizontal, vertical and diagonal directions; the backend supports forward and reverse selection.
- Calls the backend selection-validation endpoint.
- Green feedback for correct selections and red feedback for incorrect selections.
- Word list, progress bar, elapsed timer and completion state.
- API connection indicator and useful network/API errors.
- No paid frontend dependencies or services. Hosting can use a free static-site tier.

## Requirements

- Node.js 20.19+ or 22.12+ recommended.
- WordQuest Milestone 1 FastAPI backend running locally.
- Backend CORS must allow the frontend origin (default Vite origin: `http://localhost:5173`).

## Setup

```bash
cd wordquest-frontend
npm install
cp .env.example .env
```

Edit `.env` if your backend is not running at `http://localhost:8000`:

```env
VITE_API_BASE_URL=http://localhost:8000
```

Start the frontend:

```bash
npm run dev
```

Open http://localhost:5173.

## Production build

```bash
npm run build
npm run preview
```

The production files are written to `dist/`. Deploy this folder to a free static hosting plan such as Netlify or Cloudflare Pages.

Set `VITE_API_BASE_URL` in the hosting dashboard to the deployed FastAPI URL before building.

## API contract used

- `GET /health`
- `GET /api/v1/categories`
- `POST /api/v1/puzzles/generate`
  - Request: `{ "category_id": 1, "difficulty": "easy" }`
- `POST /api/v1/puzzles/{puzzle_id}/validate`
  - Request: `{ "start_row": 0, "start_col": 0, "end_row": 0, "end_col": 4 }`

Expected generated puzzle fields: `id`, `grid` (array of rows), and `word_list` (array of strings). Optional `title` and `difficulty` are also supported.

Expected validation response: one of `is_correct`, `correct`, or `valid` set to `true` for a successful match, plus `word` containing the matched word. An optional `message` is shown for incorrect selections.

## Important integration note

This frontend follows the Milestone 1 API shape agreed in the project handover. If your locally running backend uses different Pydantic field names or response wrappers, compare the actual schemas at `http://localhost:8000/docs` and adjust `src/api.ts` only. Category responses may be a plain array or an object containing `items`, `categories`, or `results`.

## Not included yet (planned later milestones)

- Guest session creation and five-puzzle free-play enforcement.
- Signup/login, Google/Facebook/phone authentication.
- Subscription plans, checkout, payment webhooks and account billing.
- Persistent user progress, scores, achievements and leaderboards.
- Admin dashboard and protected content management.

Do not treat this milestone as production-ready authentication or subscription software. The backend's category/word write endpoints must be protected before public deployment.
