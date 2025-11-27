# 🧠 DeepResearch Agent Swarm

![Python](https://img.shields.io/badge/Python-3.10%2B-blue)
![React](https://img.shields.io/badge/Frontend-React-61DAFB)
![Gemini](https://img.shields.io/badge/AI-Gemini%202.5-orange)
![LangGraph](https://img.shields.io/badge/Orchestration-LangGraph-green)

**DeepResearch** is an autonomous AI agent swarm that conducts deep, multi-hop research on any topic. Unlike standard chatbots, it plans its own research, browses the live web using a persistent browser session, reads PDFs, verifies facts, and compiles comprehensive reports with visualizations.

## ✨ Features

- **🕵️‍♂️ Autonomous Browser Agent:** Uses Selenium to navigate websites, handle cookie banners, and extract clean text just like a human analyst.
- **🧠 Multi-Agent Swarm:** Orchestrated by **LangGraph**, utilizing specialized agents for Planning, Retrieval, Analysis, and Reporting.
- **📚 Local Memory (RAG):** Indexes scraped content into a local vector database using **LlamaIndex** for grounded fact-checking.
- **⚡ Real-Time Streaming:** The React frontend visualizes the agent's "thought process" and actions live via Server-Sent Events (SSE).
- **📊 Auto-Visualization:** Detects data in research findings and automatically generates Python/Matplotlib charts.

## 🏗️ Architecture

The system operates as a directed graph of agents:

1.  **Coordinator:** Breaks down the user query into a research plan (Table of Contents).
2.  **Web Scraper:** Executes live Google searches and scrapes top results (handling PDFs and dynamic JS).
3.  **Vector Store:** Scraped data is embedded and stored for semantic retrieval.
4.  **Analyst:** Synthesizes findings, identifies data for charts, and drafts the content.
5.  **Publisher:** Formats the final output into a Markdown report.

## 🚀 Getting Started

### Prerequisites

- Python 3.10+
- Node.js & npm
- Google Chrome (for Selenium)
- Google Gemini API Key

## 📂 Project Structure

```text
Deep-Research-Swarm/
├── backend/                 # Python Backend & AI Logic
│   ├── main.py              # LangGraph workflow & agent orchestration
│   ├── server.py            # FastAPI server handling Chat & SSE streams
│   ├── tools.py             # Tools definition (Search, Report Saver, Visualizer)
│   ├── sel.py               # Persistent Selenium browser session logic
│   ├── database.py          # LlamaIndex vector store & retrieval logic
│   ├── stream_manager.py    # Manages real-time event streaming to frontend
│   ├── browserOperation.py  # DOM-based text extraction & browser focus
│   ├── cleanTextData.py     # Intelligent text cleaning & noise removal
│   ├── pdfHandler.py        # PDF downloading & content parsing
│   ├── notify.py            # System notification utilities
│   └── requirements.txt     # Python dependency list
├── frontend/                # React Frontend
│   ├── public/              # Static assets
│   ├── src/
│   │   └── App.jsx          # Main application UI & WebSocket logic
│   ├── package.json         # Node.js dependencies
│   └── vite.config.js       # Vite build configuration
├── .gitignore               # Ignored files (secrets, env, cache)
└── README.md                # Project documentation
```
### Installation

1.  **Clone the repository**
    ```bash
    git clone https://github.com/rishavkumar-7/Deep-Research-Swarm.git
    cd DeepResearch-Swarm
    ```

2.  **Backend Setup**
    ```bash
    cd backend
    pip install -r requirements.txt
    ```
    *Note: Ensure you set your `GOOGLE_API_KEY` in environment variables or in `database.py`.*

3.  **Frontend Setup**
    ```bash
    cd ../frontend
    npm install
    ```

### Running the App

1.  **Start the Backend Server**
    ```bash
    # Inside /backend directory
    python server.py
    ```
    The API will run on `http://localhost:8000`.

2.  **Start the Frontend**
    ```bash
    # Inside /frontend directory
    npm run dev
    ```
    Open `http://localhost:5173` to access the UI.

## 🎮 Usage

1.  Launch the web interface.
2.  Toggle **"Deep Research"** mode.
3.  Enter a complex query (e.g., *"Market trends in generative AI for 2025"*).
4.  Watch as the agents plan, browse, and generate a report.
5.  Find generated reports in `backend/research_reports/`.

## 🤝 Contributing

Pull requests are welcome. For major changes, please open an issue first to discuss what you would like to change.

## 📄 License

[MIT](https://choosealicense.com/licenses/mit/)
