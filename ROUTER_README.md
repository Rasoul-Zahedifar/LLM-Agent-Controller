# LLM-Agent-Controller Router

This router provides a unified entry point for the LLM-Agent-Controller application, serving as a landing page and routing system for different components.

## Features

- **Landing Page**: Beautiful first page with three interactive cards
- **LLM-Agent-Controller**: Routes to Streamlit application (`main.py`)
- **Flash Cards**: Routes to flash card topics (`topics.html`)
- **Education Portal**: Routes to education courses (`index.html`)

## Quick Start

### Option 1: Using the startup script (Recommended)
```bash
./start_router.sh
```

### Option 2: Manual setup
```bash
# Activate conda environment
source ~/anaconda3/etc/profile.d/conda.sh
conda activate agent

# Install dependencies
npm install

# Start the router
node router.js
```

## Routes

- **`/`** - Landing page with three interactive cards
- **`/app`** - LLM-Agent-Controller (Streamlit application)
- **`/flashcard`** - Flash card topics
- **`/education`** - Education portal
- **`/health`** - Health check endpoint

## Requirements

- Node.js (for the router server)
- Conda environment named "agent" (for Streamlit application)
- Python with Streamlit (in the agent environment)

## How it Works

1. **Landing Page**: When you visit `http://localhost:3000`, you see the first page with three cards
2. **Card Clicks**: Each card has a click handler that shows a loading screen and redirects to the appropriate route
3. **Streamlit App**: The LLM-Agent-Controller card starts the Streamlit application using the "agent" conda environment
4. **Static Content**: Flash cards and education portal serve static HTML files

## File Structure

```
├── router.js              # Main router server
├── start_router.sh        # Startup script
├── package.json          # Node.js dependencies
├── static/
│   ├── first_page/
│   │   └── first_page.html    # Landing page
│   ├── flash_card/
│   │   └── topics.html        # Flash card topics
│   └── education/
│       └── index.html         # Education portal
└── main.py               # Streamlit application
```

## Environment Setup

The router automatically:
- Activates the "agent" conda environment
- Starts Streamlit with the correct environment
- Serves static files from the appropriate directories

## Troubleshooting

1. **Node.js not found**: Install Node.js or ensure it's in your PATH
2. **Conda environment not found**: Ensure the "agent" environment exists
3. **Port already in use**: Change the PORT environment variable or kill the process using port 3000
4. **Streamlit not starting**: Check that Streamlit is installed in the "agent" environment

## Customization

- **Port**: Set the `PORT` environment variable to change the server port
- **Conda path**: Modify the conda path in `router.js` if your conda installation is different
- **Streamlit port**: Change the Streamlit port in the `/app` route if needed
