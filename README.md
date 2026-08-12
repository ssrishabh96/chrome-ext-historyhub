# HistoryHub — Smart History Search & Analytics

A beautiful, powerful Chrome extension for searching, analyzing, and exporting your browser history.

## Features

- **Full-Text Search** — Search across page titles and URLs instantly with debounced input
- **Date Range Filters** — Filter history by custom date ranges (defaults to last 7 days)
- **Three View Modes:**
  - **List View** — Chronological list with favicons, visit counts, and relative timestamps
  - **Top Domains** — Ranked domain analytics with visit bars showing your most-visited sites
  - **Timeline** — Grouped by day with sticky date headers for easy browsing
- **CSV Export** — One-click export of filtered history to CSV with title, URL, timestamp, visit count, and domain
- **Smart Formatting** — Relative time display ("5m ago", "Yesterday 2:30 PM", "Mon 3:15 PM")
- **Clean Dark UI** — Modern dark theme with smooth hover states and scrolling
- **Keyboard Shortcuts** — Escape to clear search

## Privacy

- **Zero network requests** — All data comes from Chrome's local history API
- **No tracking, no analytics** — Your browsing data never leaves your browser
- **No paid APIs** — 100% free, no subscriptions required

## Permissions

- `history` — Read browser history for search and display
- `storage` — Save user preferences (view mode, date range)

## Installation

1. Download or clone this repository
2. Open `chrome://extensions/` in Chrome
3. Enable "Developer mode" (top right)
4. Click "Load unpacked" and select the `historyhub` folder
5. Pin the extension to your toolbar for quick access

## Screenshots

See the `screenshots/` directory for extension previews.

## License

MIT License — free to use and modify.
