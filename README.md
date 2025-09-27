<!-- Improved compatibility of back to top link: See: https://github.com/othneildrew/Best-README-Template/pull/73 -->
<a name="readme-top"></a>
<!--
*** Thanks for checking out the Best-README-Template. If you have a suggestion
*** that would make this better, please fork the repo and create a pull request
*** or simply open an issue with the tag "enhancement".
*** Don't forget to give the project a star!
*** Thanks again! Now go create something AMAZING! :D
-->



<!-- PROJECT SHIELDS -->
<!--
*** I'm using markdown "reference style" links for readability.
*** Reference links are enclosed in brackets [ ] instead of parentheses ( ).
*** See the bottom of this document for the declaration of the reference variables
*** for contributors-url, forks-url, etc. This is an optional, concise syntax you may use.
*** https://www.markdownguide.org/basic-syntax/#reference-style-links
-->
<!-- [![Contributors][contributors-shield]][contributors-url]
[![Forks][forks-shield]][forks-url]
[![Stargazers][stars-shield]][stars-url]
[![Issues][issues-shield]][issues-url] -->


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
      </ul>
    </li>
    <li>
      <a href="#usage">Usage</a>
      <ul>
        <li><a href="#example-queries">Example Queries</a></li>
        <li><a href="#topics-covered">Topics Covered</a></li>
      </ul>
    </li>
    <li><a href="#contact">Contact</a></li>
  </ol>
</details>


<!-- ABOUT THE PRODUCT -->
## About The Product

<div align="justify"> 
The LLM-Agent-Controller, developed by AIDACS, is a multi-agent large language model (LLM) chatbot designed to assist with questions in Control Engineering. Users can interact with the system in natural language and receive real-time answers in their preferred format, including PDF, plain text, and more.
The system features a central controller agent that coordinates several specialized auxiliary agents, each responsible for key tasks such as controller design, model representation, control analysis, time-domain response, and simulation.

Equipped with advanced capabilities such as Retrieval-Augmented Generation (RAG), Chain-of-Thought reasoning, self-critique and correction, and efficient memory management, the LLM-Agent-Controller offers accurate and context-aware responses. It is specifically designed for ease of use, requiring no prior knowledge of Control Theory. Users can simply describe their problems in plain language and receive comprehensive, real-time solutions tailored to their needs.
</div>

<!-- Features -->
### Features

<div align="justify">

- **Universal LLM Agent for Control Theory:**  
  The first powerful multi-agent LLM system specifically designed for Control Theory, offering comprehensive tools for controller design, system modeling, time- and frequency-domain simulations, and stability analysis.

- **Multi-Agent Framework for Adaptability and Versatility:**  
  A novel architecture where multiple specialized LLM agents collaborate under a central supervisor, ensuring robust, flexible workflows that efficiently handle diverse user requests.

- **Retrieval-Augmented Generation (RAG) Knowledge Support:**  
  Integrates external knowledge bases to retrieve relevant, trusted information, providing accurate, context-aware, and comprehensive responses tailored to user queries.

- **Advanced Reasoning and Workflow Optimization:**  
  Employs sophisticated reasoning techniques like Chain-of-Thought (CoT) and Tree-of-Thought (ToT), dynamically adapting workflows to improve decision-making and deliver precise, reliable results.

- **Self-Correcting Mechanism for Robustness:**  
  Automatically verifies the accuracy of its responses and detects potential errors during execution, ensuring consistent and reliable performance.

- **End-to-End User-Friendly Interaction:**  
  Allows natural language queries without prior Control Theory expertise, supports memory for personalized interactions, and offers flexible communication modes (voice, text) and output formats (PDF, plain text, multiple languages).
 </div>

<p align="right">(<a href="#readme-top">back to top</a>)</p>



<!-- GETTING STARTED -->
---

## 🚀 Getting Started

This guide explains how to set up and run the **LLM-Agent Controller** — a Streamlit-based interface for interacting with multiple cooperative agents using LLMs, visualizations, and document handling.

---

### ✅ Requirements

Make sure you have the following installed:

- Python 3.11.x
- pip (latest)
- Git
- OpenAI API Key
- Conda *(optional)*
- Docker *(optional)*

---

### 📦 Installation (Without Docker)

1. **Clone the repository**:

    ```bash
    git clone https://github.com/Rasoul-Zahedifar/LLM-Agent-Controller.git
    cd LLM-Agent-Controller
    ```

2. **Create a virtual environment** *(recommended)*:

    ```bash
    python -m venv .venv
    source .venv/bin/activate      # On Windows: .venv\Scripts\activate
    ```
    or
   
    ```bash
    conda create -n llm-agents python=3.11
    conda activate llm-agents
    ```

4. **Install Python dependencies**:

    ```bash
    pip install --upgrade pip
    pip install -r requirements.txt
    ```

5. **Set your API key**:

    Create a `.env` file in the root directory:

    ```bash
    echo OPENAI_API_KEY=your_api_key_here > .env
    ```

6. **Run the Streamlit app**:

    ```bash
    streamlit run main.py
    ```

    Open [http://localhost:8501](http://localhost:8501) in your browser.

---

### 🐳 Running with Docker (Recommended)

1. **Clone the repository**:

    ```bash
    git clone https://github.com/Rasoul-Zahedifar/LLM-Agent-Controller.git
    cd LLM-Agent-Controller
    ```

2. **Build the Docker image**:

    ```bash
    docker build -t llm-agents-app .
    ```

3. **Set up the `.env` file**:

    In the root folder (same level as `Dockerfile`), create a file named `.env`:

    ```env
    OPENAI_API_KEY=your_api_key_here
    ```

4. **Run the container**:

    ```bash
    docker run -p 8501:8501 --env-file .env llm-agents-app
    ```

    Open [http://localhost:8501](http://localhost:8501)

---

### 📁 Uploading Files

You can upload `PDF` or `TXT` files in the Streamlit interface. Uploaded files are saved in:

```bash
uploaded_docs/
```

<p align="right">(<a href="#readme-top">back to top</a>)</p>



<!-- USAGE EXAMPLES -->
## Usage

<div align="justify"> 
After installation, run the main application script. You can input plain-language control theory problems, and the system will interpret, analyze, and solve them using its agent architecture. 
</div>

<!-- Example Queries -->
### Example Queries

<div align="justify"> 
Here are some sample queries you can ask the LLM-Agent-Controller:

- **"Compute the step response** of a system with transfer function `num = [1]`, `den = [1, 2, 1]`."

- **"Use Ackermann's formula** to place the poles of a system with  
  `A = [[0, 1], [-2, -3]]`,  
  `B = [[0], [1]]`,  
  at `[-1, -2]`."

- **"Plot the Nyquist diagram** for a system with transfer function `num = [1]`, `den = [1, 2, 1]`."
</div>

<!-- Topics Covered -->
### Topics Covered

- **System Modeling:**  
  Linear and nonlinear input/output systems in both state-space and frequency domains.

- **Simulation and Analysis:**  
  Time-domain (step, impulse, forced) and frequency-domain (Bode, Nyquist, Nichols) responses.

- **Interconnections:**  
  Block diagram algebra for serial, parallel, and feedback configurations.

- **Control Analysis:**  
  Stability, reachability, observability, phase plane analysis, root locus, and stability margins.

- **Control Design Techniques:**  
  Eigenvalue placement, LQR, H₂, H∞, and model predictive control (MPC/RHC).

- **Trajectory Generation:**  
  Optimal control methods and differential flatness for planning and tracking.

- **Model Reduction:**  
  Balanced realizations and Hankel singular value analysis for simplified system representations.

- **State Estimation:**  
  Kalman filter (LQE), maximum likelihood estimation (MLE), and moving horizon estimation (MHE).

<p align="right">(<a href="#readme-top">back to top</a>)</p>


<!-- CONTACT -->
## Contact

Rasoul Zahedifar - rasoul.zahedifar75@gmail.com

Seyed Ali Mirghasemi - sam717269@gmail.com

GitHub Link: [https://github.com/LLM-Agent-Controller](https://github.com/Rasoul-Zahedifar/LLM-Agent-Controller/tree/main)

Journal Link: [https://www.arxiv.org/LLM-Agent-Controller](https://arxiv.org/abs/2505.19567)

<p align="right">(<a href="#readme-top">back to top</a>)</p>



<!-- MARKDOWN LINKS & IMAGES -->
<!-- https://www.markdownguide.org/basic-syntax/#reference-style-links -->
[contributors-shield]: https://img.shields.io/github/contributors/Rasoul-Zahedifar/LLM-Agent-Controller.svg?style=for-the-badge
[contributors-url]: https://github.com/Rasoul-Zahedifar/LLM-Agent-Controller/graphs/contributors
[forks-shield]: https://img.shields.io/github/forks/Rasoul-Zahedifar/LLM-Agent-Controller.svg?style=for-the-badge
[forks-url]: https://github.com/Rasoul-Zahedifar/LLM-Agent-Controller/network/members
[stars-shield]: https://img.shields.io/github/stars/LLM-Agent-Controller.svg?style=for-the-badge
[stars-url]: https://github.com/Rasoul-Zahedifar/LLM-Agent-Controller/stargazers
[issues-shield]: https://img.shields.io/github/issues/LLM-Agent-Controller.svg?style=for-the-badge
[issues-url]: https://github.com/Rasoul-Zahedifar/LLM-Agent-Controller/issues


