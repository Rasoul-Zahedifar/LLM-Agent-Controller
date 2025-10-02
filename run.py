import subprocess
import time
import webbrowser

# ANSI color codes
BLUE = "\033[94m"
GREEN = "\033[92m"
RED = "\033[91m"
RESET = "\033[0m"

VENV_ACTIVATE = ".venv\\Scripts\\Activate.ps1"

def install_backend_packages():
    """Install Python packages for backend."""
    print(f"{BLUE}[INFO] Installing backend Python packages...{RESET}")
    backend_command = f'powershell -Command "& \'{VENV_ACTIVATE}\'; python -m pip install -r requirements.txt"'
    subprocess.run(backend_command, shell=True)
    print(f"{GREEN}[SUCCESS] Backend packages installed.{RESET}")

def install_frontend_packages():
    """Install Node packages for frontend."""
    print(f"{BLUE}[INFO] Installing frontend Node packages...{RESET}")
    frontend_command = 'powershell -Command "cd frontend; npm install"'
    subprocess.run(frontend_command, shell=True)
    print(f"{GREEN}[SUCCESS] Frontend packages installed.{RESET}")

def run_streamlit():
    """Start Streamlit backend in a new terminal."""
    print(f"{BLUE}[INFO] Starting Streamlit server...{RESET}")
    streamlit_command = f'powershell -NoExit -Command "& \'{VENV_ACTIVATE}\'; cd backend; python -m streamlit run app.py --server.headless true"'
    streamlit_process = subprocess.Popen(
        streamlit_command,
        shell=True
    )
    return streamlit_process

def run_api():
    """Start FastAPI server for chat endpoint."""
    print(f"{BLUE}[INFO] Starting API server (FastAPI)...{RESET}")
    api_command = f'powershell -NoExit -Command "& \'{VENV_ACTIVATE}\'; cd backend; python -m uvicorn main:app --port 8000 --reload"'
    api_process = subprocess.Popen(
        api_command,
        shell=True
    )
    return api_process

def run_frontend():
    """Start frontend dev server (React + Vite) in a new terminal."""
    print(f"{BLUE}[INFO] Starting frontend server (React + Vite)...{RESET}")
    frontend_command = 'powershell -NoExit -Command "cd frontend; npm run dev"'
    frontend_process = subprocess.Popen(
        frontend_command,
        shell=True
    )
    return frontend_process

def open_browser():
    """Open frontend in default browser after a short delay."""
    print(f"{BLUE}[INFO] Waiting a few seconds before opening frontend in browser...{RESET}")
    time.sleep(5)
    print(f"{BLUE}[INFO] Opening frontend in browser...{RESET}")
    webbrowser.open("http://localhost:5173/")

def main():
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
        streamlit_process.terminate()
        api_process.terminate()
        frontend_process.terminate()

if __name__ == "__main__":
    main()