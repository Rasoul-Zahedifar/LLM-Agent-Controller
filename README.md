# LLM-Agent-Controller

<!-- Improved compatibility of back to top link -->
<a name="readme-top"></a>

<!-- TABLE OF CONTENTS -->
<details>
  <summary>Table of Contents</summary>
  <ol>
    <li>
      <a href="#about-the-product">About The Product</a>
      <ul>
        <li><a href="#features">Features</a></li>
      </ul>
    </li>
    <li>
      <a href="#getting-started">Getting Started</a>
      <ul>
        <li><a href="#prerequisites">Prerequisites</a></li>
        <li><a href="#installation">Installation</a></li>
        <li><a href="#launching-the-application">Launching the Application</a></li>
      </ul>
    </li>
    <li>
      <a href="#usage">Usage</a>
      <ul>
        <li><a href="#example-queries">Example Queries</a></li>
        <li><a href="#topics-covered">Topics Covered</a></li>
      </ul>
    </li>
    <li><a href="#troubleshooting">Troubleshooting</a></li>
    <li><a href="#contact">Contact</a></li>
  </ol>
</details>

## About The Product

The LLM-Agent-Controller, developed by AIDACS, is a multi-agent large language model (LLM) chatbot designed to assist with Control Engineering queries. It allows users to ask questions in natural language and receive real-time answers in formats like PDF or plain text. The system features a central controller agent that coordinates specialized auxiliary agents for tasks such as controller design, model representation, control analysis, time-domain response, and simulation.

With advanced features like Retrieval-Augmented Generation (RAG), Chain-of-Thought reasoning, self-critique, and efficient memory management, the LLM-Agent-Controller delivers accurate, context-aware responses. It’s designed to be user-friendly, requiring no prior knowledge of Control Theory. Users can describe problems in plain language and receive tailored, comprehensive solutions.

### Features

- **Universal LLM Agent for Control Theory:** A powerful multi-agent system for controller design, system modeling, time- and frequency-domain simulations, and stability analysis.
- **Multi-Agent Framework:** Multiple specialized LLM agents collaborate under a central supervisor for robust and flexible workflows.
- **Retrieval-Augmented Generation (RAG):** Integrates external knowledge bases for accurate, context-aware responses.
- **Advanced Reasoning:** Uses Chain-of-Thought (CoT) and Tree-of-Thought (ToT) to optimize decision-making and deliver precise results.
- **Self-Correcting Mechanism:** Verifies response accuracy and detects errors for reliable performance.
- **User-Friendly Interaction:** Supports natural language queries, memory for personalized interactions, and multiple output formats (PDF, plain text, multiple languages).

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## 🚀 Getting Started

This section provides detailed instructions to set up and launch the **LLM-Agent-Controller**, a web application built with React, Vite, Python, and FastAPI. The application consists of a Streamlit backend, a FastAPI server, and a React + Vite frontend. Follow these steps carefully to prepare and start the application on Windows or Linux.

### ✅ Prerequisites

Before starting, ensure the following tools are installed on your system:

- **Python 3.11.x**: Download from [python.org](https://www.python.org/downloads/). Verify with `python --version` (Windows) or `python3 --version` (Linux).
- **Node.js (v16 or later)**: Required for the React + Vite frontend. Download from [nodejs.org](https://nodejs.org/). Verify with `node --version` and `npm --version`.
- **Git**: For cloning the repository. Download from [git-scm.com](https://git-scm.com/). Verify with `git --version`.
- **OpenAI API Key**: Obtain from [platform.openai.com](https://platform.openai.com/) for accessing LLM functionality.
- **Docker** (optional): For containerized setup. Download from [docker.com](https://www.docker.com/). Verify with `docker --version`.
- **Conda** (optional): For managing Python environments. Download from [anaconda.com](https://www.anaconda.com/). Verify with `conda --version`.

### 📦 Installation

Follow these steps to set up the project on your local machine. These instructions assume you’re starting from scratch.

1. **Clone the Repository**:

   Open a terminal (Command Prompt or PowerShell on Windows, or any terminal on Linux) and execute:

   ```bash
   git clone https://github.com/Rasoul-Zahedifar/LLM-Agent-Controller.git
   cd LLM-Agent-Controller
   ```

   This downloads the project files and navigates to the project directory.

2. **Set Up a Python Virtual Environment**:

   Creating a virtual environment isolates the project’s Python dependencies.

   **On Windows**:
   ```bash
   python -m venv .venv
   .venv\Scripts\activate
   ```

   **On Linux**:
   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   ```

   After activation, your terminal prompt should show the virtual environment name (e.g., `(.venv)`). If using Conda:

   ```bash
   conda create -n llm-agents python=3.11
   conda activate llm-agents
   ```

3. **Install Backend Python Dependencies**:

   With the virtual environment activated, install the required Python packages:

   ```bash
   pip install --upgrade pip
   pip install -r requirements.txt
   ```

   This installs dependencies like Streamlit, FastAPI, and others listed in `requirements.txt`.

4. **Install Frontend Node.js Dependencies**:

   Navigate to the `frontend` directory and install Node.js packages:

   ```bash
   cd frontend
   npm install
   cd ..
   ```

   This installs React, Vite, and other frontend dependencies.

5. **Configure the OpenAI API Key**:

   Create a `.env` file in the project root directory to store your OpenAI API key:

   **On Windows**:
   ```bash
   echo OPENAI_API_KEY=your_api_key_here > .env
   ```

   **On Linux**:
   ```bash
   echo "OPENAI_API_KEY=your_api_key_here" > .env
   ```

   Replace `your_api_key_here` with your actual OpenAI API key. Ensure no extra spaces or quotes are added unless specified.

### 🏃 Launching the Application

The application requires three components to be active: the Streamlit backend, the FastAPI server, and the React + Vite frontend. You’ll need to start each in a separate terminal. Below are detailed instructions for Windows and Linux.

#### On Windows

1. **Start the Streamlit Backend**:

   Open a terminal (Command Prompt or PowerShell) and navigate to the project directory:

   ```bash
   cd path\to\LLM-Agent-Controller
   ```

   Activate the virtual environment:

   ```bash
   .venv\Scripts\activate
   ```

   Navigate to the `backend` directory and start the Streamlit server:

   ```bash
   cd backend
   python -m streamlit run app.py --server.headless true
   ```

   The Streamlit server will start on `http://localhost:8501`. Keep this terminal open.

2. **Start the FastAPI Server**:

   Open a second terminal, navigate to the project directory, and activate the virtual environment:

   ```bash
   cd path\to\LLM-Agent-Controller
   .venv\Scripts\activate
   ```

   Navigate to the `backend` directory and start the FastAPI server:

   ```bash
   cd backend
   python -m uvicorn main:app --port 8000 --reload
   ```

   The FastAPI server will start on `http://localhost:8000`. Keep this terminal open.

3. **Start the React + Vite Frontend**:

   Open a third terminal, navigate to the project directory, and enter the `frontend` directory:

   ```bash
   cd path\to\LLM-Agent-Controller\frontend
   npm run dev
   ```

   The frontend will start on `http://localhost:5173`. Keep this terminal open.

4. **Access the Application**:

   Open a web browser and go to [http://localhost:5173](http://localhost:5173) to interact with the application. The Streamlit interface (if needed) is available at [http://localhost:8501](http://localhost:8501), and the FastAPI server runs on [http://localhost:8000](http://localhost:8000).

5. **Stop the Application**:

   To stop the servers, press `Ctrl+C` in each terminal where the Streamlit, FastAPI, and frontend processes are running.

#### On Linux

1. **Start the Streamlit Backend**:

   Open a terminal and navigate to the project directory:

   ```bash
   cd /path/to/LLM-Agent-Controller
   ```

   Activate the virtual environment:

   ```bash
   source .venv/bin/activate
   ```

   Navigate to the `backend` directory and start the Streamlit server:

   ```bash
   cd backend
   python3 -m streamlit run app.py --server.headless true
   ```

   The Streamlit server will start on `http://localhost:8501`. Keep this terminal open.

2. **Start the FastAPI Server**:

   Open a second terminal, navigate to the project directory, and activate the virtual environment:

   ```bash
   cd /path/to/LLM-Agent-Controller
   source .venv/bin/activate
   ```

   Navigate to the `backend` directory and start the FastAPI server:

   ```bash
   cd backend
   python3 -m uvicorn main:app --port 8000 --reload
   ```

   The FastAPI server will start on `http://localhost:8000`. Keep this terminal open.

3. **Start the React + Vite Frontend**:

   Open a third terminal, navigate to the project directory, and enter the `frontend` directory:

   ```bash
   cd /path/to/LLM-Agent-Controller/frontend
   npm run dev
   ```

   The frontend will start on `http://localhost:5173`. Keep this terminal open.

4. **Access the Application**:

   Open a web browser and go to [http://localhost:5173](http://localhost:5173) to interact with the application. The Streamlit interface (if needed) is available at [http://localhost:8501](http://localhost:8501), and the FastAPI server runs on [http://localhost:8000](http://localhost:8000).

5. **Stop the Application**:

   To stop the servers, press `Ctrl+C` in each terminal where the Streamlit, FastAPI, and frontend processes are running.

#### Optional: Running with Docker

1. **Build the Docker Image**:

   Open a terminal, navigate to the project directory, and build the Docker image:

   ```bash
   cd /path/to/LLM-Agent-Controller
   docker build -t llm-agents-app .
   ```

2. **Set Up the `.env` File**:

   Create a `.env` file in the project root directory:

   ```bash
   echo "OPENAI_API_KEY=your_api_key_here" > .env
   ```

   Replace `your_api_key_here` with your OpenAI API key.

3. **Start the Docker Container**:

   ```bash
   docker run -p 8501:8501 -p 8000:8000 -p 5173:5173 --env-file .env llm-agents-app
   ```

4. **Access the Application**:

   - Frontend: [http://localhost:5173](http://localhost:5173)
   - Streamlit: [http://localhost:8501](http://localhost:8501)
   - FastAPI: [http://localhost:8000](http://localhost:8000)

5. **Stop the Container**:

   Press `Ctrl+C` in the terminal or find the container ID and stop it:

   ```bash
   docker ps
   docker stop <container_id>
   ```

### 📁 Uploading Files

You can upload `PDF` or `TXT` files through the Streamlit interface at [http://localhost:8501](http://localhost:8501). Uploaded files are saved in the `uploaded_docs/` directory in the project root.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Usage

Once the application is running, access the frontend at [http://localhost:5173](http://localhost:5173). Enter plain-language control theory problems, and the system will interpret, analyze, and solve them using its multi-agent architecture.

### Example Queries

- "Compute the step response of a system with transfer function `num = [1]`, `den = [1, 2, 1]`."
- "Use Ackermann’s formula to place the poles of a system with `A = [[0, 1], [-2, -3]]`, `B = [[0], [1]]`, at `[-1, -2]`."
- "Plot the Nyquist diagram for a system with transfer function `num = [1]`, `den = [1, 2, 1]`."

### Topics Covered

- **System Modeling:** Linear and nonlinear systems in state-space and frequency domains.
- **Simulation and Analysis:** Time-domain (step, impulse, forced) and frequency-domain (Bode, Nyquist, Nichols) responses.
- **Interconnections:** Block diagram algebra for serial, parallel, and feedback configurations.
- **Control Analysis:** Stability, reachability, observability, phase plane analysis, root locus, and stability margins.
- **Control Design Techniques:** Eigenvalue placement, LQR, H₂, H∞, and model predictive control (MPC/RHC).
- **Trajectory Generation:** Optimal control methods and differential flatness.
- **Model Reduction:** Balanced realizations and Hankel singular value analysis.
- **State Estimation:** Kalman filter (LQE), maximum likelihood estimation (MLE), and moving horizon estimation (MHE).

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Troubleshooting

- **Streamlit or FastAPI fails to start**: Ensure the virtual environment is activated and all dependencies are installed (`pip install -r requirements.txt`). Check that the `.env` file contains a valid OpenAI API key.
- **Frontend doesn’t load**: Verify that `npm install` was successful in the `frontend` directory. Check for errors in the terminal running `npm run dev`.
- **Port conflicts**: If ports 8501, 8000, or 5173 are in use, stop other applications or change the ports in the respective commands (e.g., `--port 8001` for FastAPI).
- **Docker issues**: Ensure Docker is running and you have sufficient permissions. Check that the `.env` file is correctly formatted.
- **Browser doesn’t open**: Manually navigate to [http://localhost:5173](http://localhost:5173) in your browser.

For further assistance, check the GitHub issues page or contact the maintainers.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Contact

Rasoul Zahedifar - rasoul.zahedifar75@gmail.com  
Seyed Ali Mirghasemi - sam717269@gmail.com  

GitHub Link: [https://github.com/Rasoul-Zahedifar/LLM-Agent-Controller](https://github.com/Rasoul-Zahedifar/LLM-Agent-Controller)  
Journal Link: [https://arxiv.org/abs/2505.19567](https://arxiv.org/abs/2505.19567)

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- MARKDOWN LINKS & IMAGES -->
[contributors-shield]: https://img.shields.io/github/contributors/Rasoul-Zahedifar/LLM-Agent-Controller.svg?style=for-the-badge
[contributors-url]: https://github.com/Rasoul-Zahedifar/LLM-Agent-Controller/graphs/contributors
[forks-shield]: https://img.shields.io/github/forks/Rasoul-Zahedifar/LLM-Agent-Controller.svg?style=for-the-badge
[forks-url]: https://github.com/Rasoul-Zahedifar/LLM-Agent-Controller/network/members
[stars-shield]: https://img.shields.io/github/stars/Rasoul-Zahedifar/LLM-Agent-Controller.svg?style=for-the-badge
[stars-url]: https://github.com/Rasoul-Zahedifar/LLM-Agent-Controller/stargazers
[issues-shield]: https://img.shields.io/github/issues/Rasoul-Zahedifar/LLM-Agent-Controller.svg?style=for-the-badge
[issues-url]: https://github.com/Rasoul-Zahedifar/LLM-Agent-Controller/issues