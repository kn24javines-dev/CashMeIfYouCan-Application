# Cash Me If You Can

DFA-assisted GCash payment verification prototype for small merchants.

## What's included

- `index.html` — responsive Home, Database, and About screens
- `style.css` — responsive styling for the navigation, validation feedback, DFA states, and database table
- `app.js` — page navigation, payment submission, field validation display, DFA animation, and Supabase transaction loading
- `server.js` — Express API and Supabase integration
- `assets/cmiyc-logo.png` — supplied project logo
- `assets/background.jpg` — supplied local-market background photo
- `assets/market-qr.jpg` — supplied QR-payment photo
- `.env.example` — environment-variable template

The redesign keeps the existing API routes and Supabase table contract. It does not insert demo transactions into the database.

## Run locally in VS Code

Use **Node.js 22 or later** for the supplied dependency versions.

### 1. Open the project

Extract the project ZIP and open the `cmiyc-ui-redesign` folder in VS Code.

### 2. Configure Supabase

Create a local `.env` file in the project root. You can copy `.env.example` and replace the placeholder values with your own Supabase project URL and publishable key:

```env
SUPABASE_URL=your_supabase_project_url
SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
FRONTEND_ORIGIN=http://127.0.0.1:5500,http://localhost:5500
PORT=3001
```

Do not upload or commit `.env` to GitHub. It is ignored by `.gitignore`.

### 3. Install dependencies

In VS Code, select **Terminal → New Terminal**, then run:

```bash
npm install
```

### 4. Start the backend

In the VS Code terminal, run:

```bash
npm start
```

Keep this terminal running. The API should be available at `http://localhost:3001`. You can check the backend at `http://localhost:3001/api/health`.

### 5. Open the frontend

Open `index.html`, right-click, and choose **Open with Live Server**. The usual address is `http://127.0.0.1:5500`.

Keep both the backend and Live Server running while testing the form and Database page.

## Push the changes to GitHub using VS Code

1. Open the project folder that is connected to your GitHub repository.
2. Copy the redesigned `index.html`, `style.css`, `app.js`, `ReadMe.md`, and `assets` folder into that project. Replace the matching old files when prompted.
3. Keep your existing `.env` file locally. Do not copy it into GitHub.
4. In VS Code, open **Source Control** from the left sidebar.
5. Review the changed files. Make sure `.env` is not listed.
6. Stage the updated files, enter a commit message such as `Redesign Cash Me If You Can UI`, and select **Commit**.
7. Select **Sync Changes** or **Push** to send the commit to GitHub.

### If the project has not been connected to GitHub yet

Open the VS Code terminal in the project folder and check the repository:

```bash
git status
git remote -v
```

If no remote is listed, connect your own repository:

```bash
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
```

Then stage and push the changes:

```bash
git add index.html style.css app.js ReadMe.md assets .gitignore .env.example
git commit -m "Redesign Cash Me If You Can UI"
git branch -M main
git push -u origin main
```

Replace the sample GitHub URL with your actual repository URL. If your default branch is not `main`, use the branch name configured in your repository.

### Confirm that `.env` is ignored

Run:

```bash
git check-ignore -v .env
```

If `.env` was already tracked in Git before, `.gitignore` alone will not untrack it. Remove it from Git tracking without deleting your local file:

```bash
git rm --cached .env
git commit -m "Stop tracking local environment file"
```

## Notes

- The frontend currently uses `http://localhost:3001` for its API. For a hosted deployment, set `window.CMIYC_API_BASE` to your deployed backend URL before `app.js` loads.
- The database summary and transaction table are populated from the live `/api/transactions` response.
- A `Mismatch` claim is recorded but must not be treated as approved.
- The project uses the Tailwind Play CDN for the UI utilities and Google Fonts / Material Symbols for typography and icons.
