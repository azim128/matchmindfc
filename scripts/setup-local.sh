#!/usr/bin/env bash
# One-time local setup for MatchMind Predictor (macOS / Linux).
#   bash scripts/setup-local.sh
# Safe to run again: it only fills in what's missing.
#
# Local development uses the Neon branch "development" (a copy of production with demo data),
# so nothing you do on localhost touches the live site.
set -euo pipefail
cd "$(dirname "$0")/.."

PROJECT_ID="jolly-bird-10663949"
DEV_BRANCH="development"
REPO="https://github.com/azim128/matchmindfc.git"
ADMIN_EMAIL="azimruet28@gmail.com"

say() { printf "\n\033[1;32m==>\033[0m %s\n" "$1"; }
warn() { printf "\033[1;33m!\033[0m %s\n" "$1"; }

# 1. Node.js 20+
say "Checking Node.js"
if ! command -v node >/dev/null 2>&1; then
  warn "Node.js is not installed. Install the LTS version from https://nodejs.org (or: brew install node), then run this again."
  exit 1
fi
major=$(node -p 'process.versions.node.split(".")[0]')
if [ "$major" -lt 20 ]; then
  warn "Node $(node -v) is too old; this project needs Node 20 or newer (https://nodejs.org)."
  exit 1
fi
echo "Node $(node -v), npm $(npm -v)"

# 2. Packages (built for this computer)
say "Installing packages (npm install)"
npm install

# 3. Git: connect this folder to the GitHub repo without touching your files
if [ ! -d .git ]; then
  say "Connecting the folder to $REPO"
  git init -q -b main
  git remote add origin "$REPO"
  if git fetch -q origin main; then
    git reset -q origin/main            # keeps the files here, just records them as the current commit
    git branch -q --set-upstream-to=origin/main main
    echo "Git ready: $(git log --oneline -1)"
    git status --short | head -20
  else
    warn "Could not reach GitHub (sign in with your GitHub account, then run this again). Skipping git."
  fi
else
  echo "Git already set up: $(git log --oneline -1 2>/dev/null || echo 'no commits')"
fi

# 4. .env.local
say "Preparing .env.local"
touch .env.local
add() { grep -q "^$1=" .env.local || echo "$1=$2" >> .env.local; }
secret() { node -e 'console.log(require("crypto").randomBytes(32).toString("base64url"))'; }
add APP_SECRET "$(secret)"
add NEON_AUTH_COOKIE_SECRET "$(secret)"
add MCP_TOKEN "dev_$(secret)"
add ADMIN_EMAILS "$ADMIN_EMAIL"
add NEXT_PUBLIC_SITE_URL "http://localhost:3000"

say "Pulling Neon settings for branch '$DEV_BRANCH' (a browser window may open to sign in to Neon)"
if npx -y neon@latest env pull --project-id "$PROJECT_ID" --branch "$DEV_BRANCH"; then
  echo "Neon settings saved to .env.local"
else
  warn "Neon sign-in didn't finish. Run:  npx neon@latest login   and then this script again."
  exit 1
fi

if grep -q "dawn-smoke\|odd-glitter" .env.local; then
  warn ".env.local points at PRODUCTION. Remove those lines and run this again."
  exit 1
fi

say "Done. Start the app with:  npm run dev   then open http://localhost:3000"
echo "Log in with your usual MatchMind account; $ADMIN_EMAIL is admin at http://localhost:3000/admin"
