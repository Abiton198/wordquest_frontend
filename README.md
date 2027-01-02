# WordQuest — Frontend

**Milestone 2 | React + TypeScript + Vite**

WordQuest is a responsive, browser-based word-search game for children and adults. The frontend provides the game interface, account experience, puzzle generation and progress tracking, while the FastAPI backend manages puzzle content, authentication, device identity, play allowances, token wallets, access codes and usage records.

The application is designed for desktop, tablet and mobile devices and uses a magazine-inspired visual style.

---

## 1. Project overview

WordQuest allows players to:

- Browse word-search categories and choose puzzle difficulty.
- Generate and play word-search puzzles.
- Find words using mouse, touch or stylus input.
- Track discovered words and puzzle completion.
- Resume unfinished puzzles where saved progress is available.
- Register and sign in using supported Firebase authentication providers.
- Play using free allowances, purchased tokens or access-code arrangements.
- Manage personal token balances.
- Activate eligible access codes.
- Use Shared Wallet access provided by another registered player.

The frontend communicates with a separate FastAPI backend. Business rules, billing, access permissions and persistent game records are enforced by the backend rather than trusted to the browser.

## 2. Technology stack

| Technology | Purpose |
|---|---|
| React | User interface and component architecture |
| TypeScript | Type safety |
| Vite | Development server and production build |
| CSS | Responsive layout and styling |
| Firebase Authentication | User authentication |
| Fetch API | Communication with the backend |
| FastAPI | Backend API |
| PostgreSQL | Persistent application data |
| Netlify | Production frontend hosting |

The frontend does not require paid UI libraries or commercial component services.

## 3. Main features

### 3.1 Landing page and navigation

- Magazine-inspired landing page.
- Responsive layout for desktop and mobile.
- Puzzle category selection.
- Difficulty selection.
- Account access and sign-in interface.
- Wallet and token information for signed-in players.
- API connection status indicator.
- Clear navigation between the home, game and account experiences.

### 3.2 Categories and difficulty

Players can select a category and generate a puzzle using one of three difficulty levels.

| Difficulty | Grid size |
|---|---:|
| Easy | 8 × 8 |
| Medium | 12 × 12 |
| Hard | 16 × 16 |

The backend supplies the generated puzzle and its word list. The frontend renders the grid using the returned puzzle data.

### 3.3 Puzzle gameplay

The game supports:

- Mouse, touch and stylus interaction through Pointer Events.
- Horizontal word selection.
- Vertical word selection.
- Diagonal word selection.
- Forward and reverse word selection.
- Correct and incorrect selection feedback.
- A word list showing discovered and undiscovered words.
- Puzzle progress indicators.
- Elapsed play time.
- Puzzle completion feedback.

Correct selections are highlighted in green, while incorrect selections receive red feedback.

Word validation is performed by the backend. The frontend does not independently decide whether a selected word is correct.

### 3.4 Word meanings

The interface supports word-meaning information through the word meaning button and modal.

Definitions are preferred over clues where available, and retrieved meanings can be cached to avoid unnecessary repeated requests.

### 3.5 Accounts and authentication

Firebase Authentication is used for supported sign-in methods:

- Google sign-in.
- Phone authentication.

The account interface displays the signed-in player's information and provides a sign-out option.

The backend maintains the corresponding player account and associates registered devices with the authenticated player.

Authentication and account identity must be verified by the backend. The frontend must never be treated as the authority for account permissions or wallet balances.

### 3.6 Guest devices and free plays

WordQuest supports device-based guest play.

The backend registers a guest device and returns a device token. The frontend stores the token and attaches it to subsequent API requests.

The current free-play allowance is:

- Five free puzzle plays per registered device.
- The allowance is maintained by the backend.
- Linking a device to an account preserves its existing free-play usage.
- Signing in does not automatically reset the device's free-play allowance.

Device identity is important for enforcing play allowances and associating game activity with the correct account.

### 3.7 Token wallet

Signed-in players can use their token wallet to fund puzzle generation.

Current token rules:

- One purchased token represents two puzzle plays.
- The base token price is R0.50.
- The minimum purchase is R20.
- Bonus tokens are added according to the applicable purchase tier.

Current bonus tiers:

| Token purchase | Bonus tokens | Total tokens |
|---:|---:|---:|
| 50 | 2 | 52 |
| 100 | 10 | 110 |
| 200 | 36 | 236 |
| 500 | 125 | 625 |

The backend maintains the authoritative wallet balance and remaining puzzle credits.

The frontend displays wallet information and communicates with the backend for wallet-related operations.

Payment processing and token crediting are handled by the backend payment integration, not by frontend-only calculations.

### 3.8 Access codes

WordQuest supports different access-code arrangements.

**Prepaid access codes**

- An owner can reserve puzzle credits for a code.
- Eligible registered or guest devices can activate prepaid access according to the backend rules.
- Puzzle usage consumes the reserved credits.
- Owners can manage their access codes.

**Shared Wallet access codes**

Shared Wallet allows an owner to share access to their personal token wallet with other registered WordQuest accounts.

Features include:

- Create a Shared Wallet code.
- Set an optional descriptive label.
- Allow unlimited members by default.
- Optionally set a maximum number of unique registered members.
- Set an optional expiry date.
- Copy and share the activation code.
- View enrolled members.
- View member names and enrollment information.
- View each member's puzzle usage.
- Refresh or reissue a code.
- Revoke a code.

Shared Wallet billing follows these rules:

1. An active Shared Wallet grant takes priority over the member's free-play allowance.
2. Puzzle credits are deducted from the owner's wallet.
3. The member's free-play allowance remains untouched when the Shared Wallet funds the puzzle.
4. If no Shared Wallet grant is active, normal free-play rules apply.
5. Once free plays are exhausted, an applicable prepaid code can be used.
6. Otherwise, the player's personal wallet is used.

Membership is associated with registered accounts, not individual devices. The same registered account can use its membership on multiple linked devices without consuming additional member slots.

The backend enforces membership limits, wallet deductions, code expiry, revocation and usage records.

**Important:** Shared Wallet access does not transfer ownership of the owner's wallet or give members permission to manage the owner's account.

### 3.9 Puzzle progress and resuming

WordQuest supports persistent unfinished puzzle progress.

The intended experience is to allow a player to return to an unfinished puzzle and continue from the saved state.

Saved progress includes:

- The associated puzzle.
- Words already discovered.
- Number of words found.
- Total number of words.
- Completion information.

The backend records progress and validates word selections.

Resuming an existing unfinished puzzle must not create a second paid play or consume another free play, token credit or prepaid access credit.

A completed puzzle is not treated as an unfinished puzzle.

### 3.10 Account screen

The account interface provides access to account information and sign-out functionality.

Signed-in users can access the relevant wallet and access-management features available to their account.

---

## 4. Project structure

The main frontend source code is located in `src/`.

Important files include:

| File | Responsibility |
|---|---|
| `src/App.tsx` | Main application component, screen navigation and application state |
| `src/api.ts` | Backend API requests, request headers, response handling and API types |
| `src/firebase.ts` | Firebase configuration and authentication initialization |
| `src/AuthModal.tsx` | Authentication interface |
| `src/SharedWalletPanel.tsx` | Shared Wallet creation and management interface |
| `src/styles.css` | Application styling and responsive layouts |
| `dist/` | Generated production build |

Other components and modules support gameplay, puzzle display, word meanings, wallet operations and account functionality.

The backend is maintained separately in the WordQuest backend repository.

---

## 5. Requirements

Recommended development environment:

- Node.js 20.19+ or 22.12+.
- npm.
- Git.
- A Firebase project configured for the supported authentication providers.
- A running WordQuest FastAPI backend for full application functionality.

The frontend can run locally without a production deployment, provided the backend and Firebase configuration are available.

## 6. Installation and local development

Clone the frontend repository:

```bash
git clone https://github.com/Abiton198/wordquest_frontend.git
cd wordquest_frontend
```

Install dependencies:

```bash
npm install
```

Configure the environment variables.

If the project provides an `.env.example` file:

```bash
cp .env.example .env.local
```

Configure the backend URL:

```env
VITE_API_BASE_URL=http://localhost:8000
```

Configure the Firebase environment variables using the exact variable names expected by `src/firebase.ts`.

Do not commit Firebase service-account credentials, private API keys, payment secrets or other sensitive configuration values.

Start the development server:

```bash
npm run dev
```

Open:

```text
http://localhost:5173
```

The backend must allow the frontend origin through its CORS configuration.

## 7. Environment configuration

### Backend API URL

The frontend uses:

```env
VITE_API_BASE_URL=http://localhost:8000
```

For production, the value must point to the deployed FastAPI backend.

Production backend:

```text
https://wordquest-backend-kxw7ede3qa-ew.a.run.app
```

Production frontend:

```text
https://wordquest2.netlify.app
```

Vite environment variables are embedded into the frontend during the build process. Changing an environment variable in Netlify requires a new production build and deployment.

Only public configuration values should be exposed through `VITE_` variables.

Never place database credentials, Firebase Admin credentials, payment secrets or private backend configuration in frontend environment variables.

## 8. Backend integration

The frontend communicates with the WordQuest FastAPI backend through `src/api.ts`.

The API layer centralizes:

- Base URL configuration.
- HTTP requests.
- JSON serialization and response parsing.
- Device-token headers.
- Firebase bearer authentication where required.
- Error handling.
- API request and response types.

The frontend should use the shared API functions rather than duplicating request logic inside individual components.

### Important API functionality

The application integrates with backend functionality for:

| API area | Purpose |
|---|---|
| Health | Check backend availability |
| Categories | Retrieve puzzle categories |
| Puzzle generation | Create a new puzzle |
| Word validation | Validate selected words |
| Puzzle progress | Retrieve and update unfinished puzzle progress |
| Guest devices | Register and identify devices |
| Player accounts | Retrieve and manage player account information |
| Device linking | Associate devices with registered accounts |
| Token wallet | Retrieve wallet information and balances |
| Payments | Support the token purchase workflow |
| Access codes | Create, activate, refresh, list and revoke access codes |
| Shared Wallets | Manage owner-created shared access and memberships |

### Main backend routes

The following routes are part of the current integration:

```text
GET  /health

GET  /api/v1/categories

POST /api/v1/puzzles/generate

POST /api/v1/puzzles/{puzzle_id}/validate

GET  /api/v1/puzzles/progress/active

GET  /api/v1/puzzles/{puzzle_id}/progress

GET  /api/v1/players/device

GET  /api/v1/players/me

POST /api/v1/players/guest

POST /api/v1/players/link

GET  /api/v1/access-codes

POST /api/v1/access-codes

POST /api/v1/access-codes/{code_id}/refresh

POST /api/v1/access-codes/{code_id}/revoke
```

Other operations, including code activation, wallet operations and payment operations, are implemented through the corresponding backend API functions.

The exact request and response structures should be taken from the current backend schemas and `src/api.ts`, rather than assumed from older milestone documentation.

For local API inspection, open:

```text
http://localhost:8000/docs
```

For production API inspection, use the deployed backend's `/docs` endpoint if enabled.

## 9. Important request and security behaviour

### Device token

The frontend stores the guest device token returned by the backend.

The shared API request layer attaches it using:

```text
X-Device-Token
```

This token identifies the registered device for backend play-allowance and device-management operations.

Do not manually create or replace device tokens in application components.

### Firebase authentication

Authenticated requests use a Firebase ID token in the Authorization header:

```text
Authorization: Bearer <Firebase-ID-Token>
```

The backend verifies the token and resolves the associated player account.

### Idempotency

Puzzle creation uses an idempotency key.

The backend uses this key to prevent duplicate puzzle creation and duplicate billing when a request is retried.

The frontend must generate and preserve the appropriate key for a logical puzzle-generation request.

### Billing authority

The browser must never calculate or independently enforce the authoritative wallet balance, free-play allowance, prepaid credits or Shared Wallet charges.

The backend is responsible for validating permissions, applying billing rules and recording transactions.

---

## 10. Production deployment

The production frontend is hosted on Netlify.

Production URL:

```text
https://wordquest2.netlify.app
```

GitHub repository:

```text
https://github.com/Abiton198/wordquest_frontend
```

The production branch is:

```text
main
```

### Build locally

Run:

```bash
npm install
npm run build
```

The TypeScript compiler and Vite build process generate the production files in:

```text
dist/
```

Preview the production build locally:

```bash
npm run preview
```

### Netlify configuration

The production build settings should use:

| Setting | Value |
|---|---|
| Repository | `Abiton198/wordquest_frontend` |
| Branch | `main` |
| Build command | `npm run build` |
| Publish directory | `dist` |

Configure `VITE_API_BASE_URL` in the Netlify environment settings.

The backend CORS configuration must allow:

```text
https://wordquest2.netlify.app
```

### Deployment process

The normal deployment workflow is:

1. Make changes locally.
2. Run the production build.
3. Test the application.
4. Review the Git changes.
5. Commit the changes.
6. Push to `main`.
7. Allow Netlify to build and publish the application.
8. Verify the production website and API connectivity.

The `dist/` directory is currently committed to the repository as part of the deployment workflow. If this deployment strategy changes, update the repository and hosting configuration together.

---

## 11. Development commands

| Command | Purpose |
|---|---|
| `npm install` | Install dependencies |
| `npm run dev` | Start the local development server |
| `npm run build` | Run TypeScript compilation and build production assets |
| `npm run preview` | Preview the production build |

Use:

```bash
npm run build
```

before committing frontend changes.

A successful build confirms that TypeScript compilation and Vite bundling have completed. It does not replace browser testing or backend integration testing.

---

## 12. Testing checklist

Before releasing frontend changes, verify the following.

### General application

- [ ] Landing page loads.
- [ ] Categories display correctly.
- [ ] Difficulty selection works.
- [ ] Puzzle generation works.
- [ ] Grid displays correctly.
- [ ] Mouse selection works.
- [ ] Touch selection works.
- [ ] Correct words are highlighted.
- [ ] Incorrect selections display feedback.
- [ ] Progress and completion states update correctly.
- [ ] Layout works on mobile and desktop.

### Authentication and accounts

- [ ] Google sign-in works.
- [ ] Phone authentication works.
- [ ] Account information displays correctly.
- [ ] Sign-out works.
- [ ] Device linking works.

### Free plays and wallet

- [ ] Guest device registration works.
- [ ] Free-play allowance is displayed correctly.
- [ ] Token balance displays correctly.
- [ ] Token purchase workflow works.
- [ ] Wallet refresh displays updated balances.

### Access codes

- [ ] Prepaid access codes can be activated.
- [ ] Shared Wallet codes can be created.
- [ ] Activation works for another registered account.
- [ ] Membership limits are enforced.
- [ ] Member usage is displayed correctly.
- [ ] Refresh and revoke operations work.
- [ ] Expired or revoked codes cannot be used.

### Puzzle progress

- [ ] Unfinished puzzle is saved.
- [ ] Saved puzzle can be resumed.
- [ ] Previously discovered words remain highlighted.
- [ ] Resuming does not consume another play credit.
- [ ] Completed puzzles are handled correctly.

### Production

- [ ] Netlify deployment succeeds.
- [ ] Production JavaScript and CSS load.
- [ ] Backend health endpoint responds.
- [ ] No unexpected browser console errors.
- [ ] No unexpected API errors.

---

## 13. Related repositories and infrastructure

### Frontend

```text
https://github.com/Abiton198/wordquest_frontend
```

### Backend

```text
https://github.com/Abiton198/wordquest_backend
```

### Production frontend

```text
https://wordquest2.netlify.app
```

### Production backend

```text
https://wordquest-backend-kxw7ede3qa-ew.a.run.app
```

### Hosting and infrastructure

| Service | Responsibility |
|---|---|
| Netlify | Frontend hosting |
| Google Cloud Run | Backend hosting |
| PostgreSQL / Neon | Persistent database |
| Firebase Authentication | User authentication |
| Google Secret Manager | Protected backend secrets |
| PayFast | Payment processing |

The frontend and backend are separate deployments. A frontend release does not automatically deploy backend changes, and a backend release does not automatically rebuild the frontend.

---

## 14. Current development status

The frontend has progressed beyond the original Milestone 1 game interface.

The current implementation includes:

- Responsive WordQuest landing page.
- Category and difficulty selection.
- Dynamic puzzle generation.
- Interactive word-search gameplay.
- Word meanings.
- Firebase Google and phone authentication.
- Guest device registration and linking.
- Free-play enforcement through the backend.
- Token wallet display and purchase integration.
- Prepaid access-code support.
- Shared Wallet creation and management.
- Shared Wallet membership and usage display.
- Persistent unfinished puzzle progress and resume support.
- Production deployment through Netlify.

The Shared Wallet backend and frontend have been committed and pushed to their respective `main` branches.

The production backend migration has been applied successfully, and the frontend deployment has been verified to serve the latest JavaScript and CSS assets.

Some areas may still require additional browser-level and end-to-end testing.

## 15. Future improvements

Potential future enhancements include:

- Automated frontend component and integration tests.
- End-to-end testing of complete account and billing workflows.
- JavaScript bundle optimisation and code splitting.
- Accessibility improvements.
- More detailed player statistics.
- Achievements and leaderboards.
- Additional language support.
- Expanded account and profile management.
- Improved administrative interfaces.

---

## 16. Important development principles

1. Keep billing and access-control decisions in the backend.
2. Use the shared API layer in `src/api.ts` for backend communication.
3. Preserve device identity and device-token behaviour.
4. Do not reset free-play usage when linking an account.
5. Do not charge players twice when resuming an unfinished puzzle.
6. Shared Wallet usage must charge the owner's wallet, not the member's wallet.
7. Keep Firebase private credentials and backend secrets out of the frontend repository.
8. Test both mobile and desktop layouts.
9. Run `npm run build` before committing.
10. Keep frontend and backend API contracts aligned.

**WordQuest is developed as a separate frontend and backend application. The frontend provides the player experience; the backend remains the authoritative source for accounts, puzzles, progress, access permissions and billing.**