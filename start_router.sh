#!/bin/bash

# Router startup script for LLM-Agent-Controller
# This script starts the router server that handles routing between different applications

echo "🚀 Starting LLM-Agent-Controller Router..."
echo "📄 First Page will be available at: http://localhost:3000"
echo "🤖 LLM-Agent-Controller will be available at: http://localhost:3000/app"
echo "📚 Flash Cards will be available at: http://localhost:3000/flashcard"
echo "🎓 Education Portal will be available at: http://localhost:3000/education"
echo ""
echo "Press Ctrl+C to stop the server"
echo ""

# Activate conda environment
echo "🔧 Activating conda environment 'agent'..."
source ~/anaconda3/etc/profile.d/conda.sh
conda activate agent

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js first."
    exit 1
fi

# Check if router.js exists
if [ ! -f "router.js" ]; then
    echo "❌ router.js not found in current directory."
    exit 1
fi

# Install Node.js dependencies if package.json exists
if [ -f "package.json" ]; then
    echo "📦 Installing Node.js dependencies..."
    npm install
fi

# Start the router server
echo "🚀 Starting router server with conda environment 'agent'..."
node router.js
