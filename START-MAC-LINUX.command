#!/bin/bash
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is not installed. Install the LTS version from https://nodejs.org, then run this file again."; read -p "Press Enter to close"; exit 1
fi
[ -d node_modules ] || { echo "First run: installing (about a minute)..."; npm install --no-audit --no-fund || { echo "Install failed."; read -p "Press Enter to close"; exit 1; }; }
OPEN_BROWSER=1 node server.js
read -p "The server stopped. Press Enter to close"
