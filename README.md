# BigQuery Release Pulse 🚀

A beautiful, responsive web application that fetches, parses, caches, and shares BigQuery Release Notes from the official Google Cloud RSS feed.

## Features

- **Automatic Live Parser**: Fetches live Atom feed data and cleanly separates multi-topic daily entries into individual release items.
- **Modern Responsive Dashboard**: Built with Outfit & JetBrains Mono typography, custom cosmic ambient glow effects, responsive card layouts, and status badges.
- **Smart Local Caching**: Caches feed data for 1 hour to ensure instant page loads while bypassing rate limits.
- **Dynamic Action controls**: Real-time searching, category-specific filtering, and update count statistics.
- **Animated Live Refresh**: Trigger a live pull of release notes directly from Google Cloud with a simple click and visual feedback.
- **Interactive X/Twitter Sharing Modal**: Prefills templates tailored to the update type, offers quick template styles (Highlight, Alert, Brief, Minimal), checks character length (max 280), and opens Twitter's official Web Intent composer.

---

## Getting Started

### Prerequisites

- Python 3.10+
- `pip`

### Setup and Installation

1. **Clone/Navigate** to this project directory:
   ```bash
   cd C:\Users\shiva\agy-cli-projects\bq-releases-notes
   ```

2. **Activate the virtual environment**:
   - **Windows (Command Prompt / PowerShell)**:
     ```powershell
     .\venv\Scripts\activate
     ```
   - **macOS / Linux**:
     ```bash
     source venv/bin/activate
     ```

3. **Install dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

4. **Run the application**:
   ```bash
   python app.py
   ```

5. Open your browser and navigate to:
   [http://127.0.0.1:5000](http://127.0.0.1:5000)

---

## File Structure

- [app.py](file:///C:/Users/shiva/agy-cli-projects/bq-releases-notes/app.py): Core Flask application serving the API and client files.
- [templates/index.html](file:///C:/Users/shiva/agy-cli-projects/bq-releases-notes/templates/index.html): Semantic layout of the application dashboard.
- [static/css/style.css](file:///C:/Users/shiva/agy-cli-projects/bq-releases-notes/static/css/style.css): Custom styled dark-mode-first CSS stylesheet with interactive animations.
- [static/js/app.js](file:///C:/Users/shiva/agy-cli-projects/bq-releases-notes/static/js/app.js): Core frontend controller logic (filters, tweet compiler, search, refresh mechanism).
- [requirements.txt](file:///C:/Users/shiva/agy-cli-projects/bq-releases-notes/requirements.txt): Python dependencies package list.
