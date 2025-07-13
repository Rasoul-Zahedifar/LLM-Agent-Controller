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

<div align="justify"> This study presents the <b>LLM-Agent-Controller</b>, a multi-agent large language model (LLM) system developed to address a wide range of problems in control engineering (Control Theory). The system integrates a central controller agent with multiple specialized auxiliary agents responsible for tasks such as controller design, model representation, control analysis, time-domain response, and simulation.

A supervisor oversees high-level decision-making and workflow coordination, enhancing the system’s reliability and efficiency. The LLM-Agent-Controller incorporates advanced capabilities including <b>Retrieval-Augmented Generation (RAG)</b>, <b>Chain-of-Thought reasoning</b>, <b>self-criticism and correction</b>, <b>efficient memory handling</b>, and <b>user-friendly natural language communication</b>.

It is designed to function without requiring users to have prior knowledge of Control Theory, enabling them to input problems in plain language and receive complete, real-time solutions.

To evaluate the system, we propose new performance metrics assessing both individual agents and the system as a whole. We test five categories of Control Theory problems and benchmark performance across three advanced LLMs. Additionally, we conduct a comprehensive qualitative conversational analysis covering all key services.

Results show that the LLM-Agent-Controller successfully solved <b>83%</b> of general tasks, with individual agents achieving an average success rate of <b>87%</b>. This research demonstrates the potential of multi-agent LLM architectures to solve complex, domain-specific problems.
</div>

<!-- Features -->
### Features

<div align="justify"> 
- 🧠 Natural language Q&A for control systems concepts  
- 📘 Supports undergraduate and graduate-level control theory  
- 🧮 Solves differential equations, transfer functions, stability analysis, etc.  
- 📊 Visualizes key concepts (block diagrams, Bode plots, etc.)  
- 🧑‍🏫 Provides detailed, pedagogical explanations—not just answers  
- 🌐 Accessible via a web interface / CLI / API *(customize based on your product)*  
 </div>

<p align="right">(<a href="#readme-top">back to top</a>)</p>



<!-- GETTING STARTED -->
## Getting Started

In order to apply the code, follow the setup instructions below:


<!-- PREREQUISITES -->
### Prerequisites

<div align="justify"> - Python 3.8+  
- Access to an LLM API (e.g., OpenAI)  
- Git installed </div>



<!-- INSTALLATION -->
### Installation

```bash
git clone https://github.com/Rasoul-Zahedifar/LLM-Agent-Controller.git
cd LLM-Agent-Controller
pip install -r requirements.txt
```


<p align="right">(<a href="#readme-top">back to top</a>)</p>



<!-- USAGE EXAMPLES -->
## Usage

<div align="justify"> After installation, run the main application script or interface. You can input plain-language control theory problems, and the system will interpret, analyze, and solve them using its agent architecture. </div>

<!-- Example Queries -->
### Example Queries

<div align="justify"> 
"What is the transfer function of a mass-spring-damper system?"

"How do you determine the stability of a system using the Routh-Hurwitz criterion?"

"Explain the difference between open-loop and closed-loop systems with examples."
 </div>

<!-- Topics Covered -->
### Topics Covered

<div align="justify"> 
Classical Control (Laplace domain, root locus, frequency response)

Modern Control (state-space, controllability, observability)

System modeling and simulation

Time and frequency domain analysis

PID controllers and tuning methods
 </div>

<p align="right">(<a href="#readme-top">back to top</a>)</p>


<!-- CONTACT -->
## Contact

Rasoul Zahedifar - rasoul.zahedifar75@gmail.com

Sayyed Ali Mirghasemi - sam717269@gmail.com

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
