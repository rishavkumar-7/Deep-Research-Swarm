import atexit
import os
from langchain_core.tools import tool
import matplotlib.pyplot as plt
import pandas as pd

# Import from your modules
from sel import PersistentBrowserSession
from database import add_to_vector_db, get_raw_context 

# --- INTEGRATION: Import Stream Manager ---
from stream_manager import stream_manager

# 1. Initialize Browser
print("--- 🌐 Launching Persistent Browser Session ---")
try:
    GLOBAL_BROWSER = PersistentBrowserSession(headless=False)
    atexit.register(GLOBAL_BROWSER.close_session)
except Exception as e:
    print(f"Error launching browser: {e}")
    GLOBAL_BROWSER = None

# 2. Scraper Tool (OPTIMIZED)
@tool
def web_scraper(queries: str):
    """
    Scrapes the web/PDFs. Input: "query1, query2"
    """
    if not GLOBAL_BROWSER: return "Error: Browser not running."
    
    # Notify UI: Scraper Started
    stream_manager.emit("agent_status", {"agent": "Web Scraper", "status": "working", "progress": 10, "log": "Initializing scrape job..."})
    
    q_list = [q.strip() for q in queries.split(",")]
    print(len(q_list))
    
    results = GLOBAL_BROWSER.runSeleniumBrowser(q_list)
    
    count = 0
    for item in results:
        for query_key, link_dict in item.items():
            for link, text_content in link_dict.items():
                if text_content and len(text_content) > 50:
                    # Add to Memory ONLY. (Fast)
                    add_to_vector_db(text_content, {"source": link, "query": query_key})
                    count += 1
    
    # Notify UI: Scraper Finished
    stream_manager.emit("agent_status", {"agent": "Web Scraper", "status": "idle", "progress": 100, "log": f"Scraped {count} items."})
    
    return f"Scraped {count} items."

# 3. Retriever Tool
@tool
def knowledge_retriever(question: str):
    """
    Retrieves raw facts/stats from the database.
    """
    # Notify UI: Retriever Active
    stream_manager.emit("log", f"🧠 Checking Knowledge Base for: {question}")
    return get_raw_context(question)

# 4. Report Saver
@tool
def save_research_report(content: str, filename: str):
    """Saves the report to a Markdown file."""
    # Notify UI: Formatter Active
    stream_manager.emit("agent_status", {"agent": "Formatter", "status": "working", "progress": 50, "log": f"Saving {filename}..."})
    
    report_dir = "research_reports"
    if not os.path.exists(report_dir): os.makedirs(report_dir)
    
    filename = filename.replace(" ", "_")
    if not filename.endswith(".md"): filename += ".md"
    filepath = os.path.join(report_dir, filename)
    
    with open(filepath, "w", encoding="utf-8") as f:
        f.write(content)
    
    # Notify UI: Formatter Done
    stream_manager.emit("agent_status", {"agent": "Formatter", "status": "idle", "progress": 100, "log": "Report Saved."})
    return f"Saved to {filepath}"

# 5. Visualization Tool
@tool
def generate_visualization(python_code: str, filename: str):
    """Generates charts using Matplotlib."""
    # Notify UI: Visualizer Active
    stream_manager.emit("agent_status", {"agent": "Deep Analyst", "status": "working", "progress": 50, "log": "Plotting data..."})
    
    try:
        img_dir = os.path.join("research_reports", "images")
        if not os.path.exists(img_dir): os.makedirs(img_dir)
        full_path = os.path.join(img_dir, filename)
        
        exec_globals = {"plt": plt, "pd": pd, "SAVE_PATH": full_path}
        cleaned_code = python_code.replace("plt.show()", "")
        # Inject save logic if missing
        if "savefig" not in cleaned_code:
            cleaned_code += f"\nplt.savefig('{full_path}')"
            
        exec(cleaned_code, exec_globals)
        return f"Chart saved to {full_path}"
    except Exception as e:
        stream_manager.emit("error", f"Chart Gen Error: {e}")
        return f"Chart Error: {e}"

ALL_TOOLS = [web_scraper, knowledge_retriever, save_research_report, generate_visualization]