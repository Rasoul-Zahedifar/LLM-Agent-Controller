import subprocess
import time
import webbrowser
import os
from pathlib import Path
import sys

# ANSI color codes (no change)
BLUE = "\033[94m"; GREEN = "\033[92m"; RED = "\033[91m"; RESET = "\033[0m"

ROOT = Path(__file__).resolve().parent
VENV_PY = ROOT / ".venv" / "Scripts" / "python.exe"  # Windows venv Python
FRONTEND_DIR = ROOT / "frontend"
BACKEND_DIR = ROOT / "backend"

# On Windows, npm is npm.cmd
NPM = "npm.cmd" if os.name == "nt" else "npm"

# Create new console windows on Windows (optional)
CREATE_NEW_CONSOLE = subprocess.CREATE_NEW_CONSOLE if os.name == "nt" else 0

def run(cmd, *, cwd=None, new_console=False):
    """Run a command and stream output."""
    print(f"{BLUE}[CMD]{RESET} {cmd} (cwd={cwd})")
    return subprocess.run(
        cmd,
        cwd=str(cwd) if cwd else None,
        check=False
    )

def popen(cmd, *, cwd=None, new_console=False):
    """Start a long-running process."""
    print(f"{BLUE}[SPAWN]{RESET} {cmd} (cwd={cwd})")
    return subprocess.Popen(
        cmd,
        cwd=str(cwd) if cwd else None,
        creationflags=CREATE_NEW_CONSOLE if new_console else 0
    )

def install_backend_packages():
    print(f"{BLUE}[INFO] Installing backend Python packages...{RESET}")
    req = ROOT / "requirements.txt"
    # Use venv's python directly; no Activate.ps1 needed
    run([str(VENV_PY), "-m", "pip", "install", "-r", str(req)])
    print(f"{GREEN}[SUCCESS] Backend packages installed.{RESET}")

def install_frontend_packages():
    print(f"{BLUE}[INFO] Installing frontend Node packages...{RESET}")
    # Use npm.cmd to avoid npm.ps1
    run([NPM, "install"], cwd=FRONTEND_DIR)
    print(f"{GREEN}[SUCCESS] Frontend packages installed.{RESET}")

def run_streamlit():
    print(f"{BLUE}[INFO] Starting Streamlit server...{RESET}")
    return popen(
        [str(VENV_PY), "-m", "streamlit", "run", "app.py", "--server.headless", "true"],
        cwd=BACKEND_DIR,
        new_console=True
    )

def run_api():
    print(f"{BLUE}[INFO] Starting API server (FastAPI)...{RESET}")
    return popen(
        [str(VENV_PY), "-m", "uvicorn", "main:app", "--port", "8000", "--reload"],
        cwd=BACKEND_DIR,
        new_console=True
    )

def run_frontend():
    print(f"{BLUE}[INFO] Starting frontend server (React + Vite)...{RESET}")
    return popen([NPM, "run", "dev"], cwd=FRONTEND_DIR, new_console=True)

def open_browser():
    print(f"{BLUE}[INFO] Waiting a few seconds before opening frontend in browser...{RESET}")
    time.sleep(5)
    print(f"{BLUE}[INFO] Opening frontend in browser...{RESET}")
    webbrowser.open("http://localhost:5173/")

def main():
    # Sanity checks
    if not VENV_PY.exists():
        print(f"{RED}[ERROR]{RESET} {VENV_PY} not found. Did you create the venv?")
        print(f"       Try: python -m venv .venv && .venv\\Scripts\\python.exe -m pip install -U pip")
        sys.exit(1)

    install_backend_packages()
    install_frontend_packages()

    streamlit_process = run_streamlit()
    api_process = run_api()
    frontend_process = run_frontend()
    open_browser()

    print(f"\n{GREEN}[END] All servers executed. Check opened terminals.{RESET}")
    try:
        streamlit_process.wait()
        api_process.wait()
        frontend_process.wait()
    except KeyboardInterrupt:
        print(f"\n{RED}[INFO] Stopping servers...{RESET}")
        for p in (streamlit_process, api_process, frontend_process):
            try: p.terminate()
            except Exception: pass

if __name__ == "__main__":
    main()
