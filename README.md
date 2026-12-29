# swordfinder

**s**tronger **word finder**. Writing tool that swaps words or phrases for stronger ones.

## How to run locally

Requires Node 24+ and a Gemini API key from [Google AI Studio](https://aistudio.google.com/).

1. Clone the repo and install dependencies:

   ```bash
   git clone https://github.com/dawxo/swordfinder.git
   cd swordfinder
   npm install
   ```

2. Create a `.dev.vars` file in the repo root:

   ```env
   GEMINI_API_KEY=your_api_key_here
   ```

3. Start the dev server:

   ```bash
   npm run dev
   ```

Open the local url printed in your terminal (usually `http://localhost:5173`).

## Shortcuts

- `↓` / `↑` / `←` / `→` — navigation of words
- `Enter` — search word or phrase
- `Space` — copy or pick word
- `/` — focus search
- `Esc` — clear search
