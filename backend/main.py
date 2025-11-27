import os
import json
from typing import TypedDict, List, Annotated
import operator
import time
import re
from stream_manager import stream_manager

if "GOOGLE_API_KEY" not in os.environ:
    # Server should handle API key injection, but we keep this check
    print("WARNING: GOOGLE_API_KEY not found in env.")

from langgraph.graph import StateGraph, END
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_core.messages import SystemMessage, HumanMessage

from tools import ALL_TOOLS, web_scraper, knowledge_retriever, save_research_report, generate_visualization
from database import save_index_to_disk

# --- HELPER: Dynamic Model Selector ---
def get_model(model_name: str, temperature: float = 0):
    """
    Returns a ChatGoogleGenerativeAI instance based on the frontend selection.
    """
    model_map = {
        "gemini-2.5-pro": "models/gemini-2.5-pro",
        "gemini-2.5-flash": "models/gemini-2.5-flash", 
        "gemini-lite": "models/gemini-2.5-flash-lite",
    }
    target_model = model_map.get(model_name, "models/gemini-2.5-flash")
    return ChatGoogleGenerativeAI(model=target_model, temperature=temperature)

# --- 2. DEFINE STATE ---
class ResearchState(TypedDict):
    task: str
    model_name: str
    table_of_contents: list 
    gathered_context: list  
    final_report: str       
    iteration: int          

# --- 3. NODE 1: PLANNER ---
def planner_node(state: ResearchState):
    task = state["task"]
    model_name = state.get("model_name", "gemini-2.5-flash")
    
    stream_manager.emit("agent_status", {"agent": "Coordinator", "status": "working", "progress": 20, "log": f"Drafting Plan using {model_name}..."})
    stream_manager.emit("thinking_step", "Decomposing query into sub-tasks...")
    
    # Use User's Prompt exactly (Temperature 0 for logic)
    llm = get_model(model_name, temperature=0)
    
    prompt = f"""
    You are a Research Lead. Your goal is to create a Table of Contents for a report on: "{task}".
    Return ONLY a Python list of strings representing the section headers.
    Example output: ["History of AI", "Current Trends", "Future Predictions"]
    """
    response = llm.invoke([HumanMessage(content=prompt)])
    
    try:
        content = response.content.strip().replace("```json", "").replace("```python", "").replace("```", "")
        toc = eval(content)
    except:
        toc = [f"{task} Overview", f"{task} Details", f"{task} Conclusion"]
        
    stream_manager.emit("log", f"📋 Plan: {toc}")
    return {"table_of_contents": toc, "gathered_context": [], "iteration": 0}

# --- 4. NODE 2: RESEARCHER ---
def research_node(state: ResearchState):
    toc = state["table_of_contents"]
    current_idx = state["iteration"]
    gathered = state["gathered_context"]
    
    if current_idx >= len(toc):
        return {"iteration": current_idx + 1}

    topic = toc[current_idx]
    
    progress_pct = int((current_idx / len(toc)) * 100)
    stream_manager.emit("agent_status", {"agent": "Coordinator", "status": "idle", "progress": 100, "log": "Plan Complete"})
    stream_manager.emit("agent_status", {"agent": "Web Scraper", "status": "working", "progress": progress_pct, "log": f"Researching: {topic}"})
    stream_manager.emit("thinking_step", f"Analyzing topic: {topic}")

    search_query = f"{state['task']} - {topic}"
    web_scraper.invoke(search_query)
    
    stream_manager.emit("agent_status", {"agent": "Fact Checker", "status": "working", "progress": 50, "log": "Verifying context..."})
    
    raw_data = knowledge_retriever.invoke(f"Details about {topic}")
    gathered.append(f"## DATA FOR SECTION: {topic}\n{raw_data}\n")
    
    return {"gathered_context": gathered, "iteration": current_idx + 1}

# --- 5. NODE 3: WRITER ---
def writer_node(state: ResearchState):
    model_name = state.get("model_name", "gemini-1.5-flash")
    
    stream_manager.emit("agent_status", {"agent": "Web Scraper", "status": "idle", "progress": 100, "log": "Scraping Complete"})
    stream_manager.emit("agent_status", {"agent": "Deep Analyst", "status": "working", "progress": 30, "log": "Synthesizing Report..."})
    stream_manager.emit("thinking_step", "Drafting final report with citations...")

    context_blob = "\n".join(state["gathered_context"])
    
    # Use User's Prompt exactly (Temperature 0.3 for creativity)
    llm_writer = get_model(model_name, temperature=0.3)

    prompt = f"""
    You are an expert Technical Writer. 
    
    TASK: Write a comprehensive research report on: "{state['task']}".
    
    MATERIAL: Use the following raw data which includes SOURCES:
    {context_blob}
    
    REQUIREMENTS:
    1. Follow the Table of Contents: {state['table_of_contents']}
    2. **CITATIONS ARE MANDATORY:** Every time you state a fact, you MUST verify it exists in the MATERIAL.
       - Format: "The market crashed in 2020 (Source: wikipedia.org/...)."
    3. Use Markdown formatting (# Title, ## Section, * bullets).
    4. Write a "References" section at the end listing all URLs used.
    5. **VISUALIZATION:** If you see statistical data suitable for a chart, insert a tag: 
       [CHART_NEEDED: Describe the data to be plotted]
    """
    
    response = llm_writer.invoke([HumanMessage(content=prompt)])
    return {"final_report": response.content}

# --- 6. NODE 4: VISUALIZER ---
def visualizer_node(state: ResearchState):
    report = state["final_report"]
    model_name = state.get("model_name", "gemini-1.5-flash")
    
    if "[CHART_NEEDED" not in report:
        return {"final_report": report}
    
    stream_manager.emit("agent_status", {"agent": "Deep Analyst", "status": "working", "progress": 80, "log": "Generating Visuals..."})
    
    # Use User's Prompt exactly
    prompt = f"""
    You are a Data Visualization Expert.
    Read this report draft:
    {report[:10000]}... (truncated)
    
    TASK:
    1. Find the "[CHART_NEEDED]" tags.
    2. Generate Python code using Matplotlib.
    3. Call `generate_visualization` tool.
    """
    
    llm = get_model(model_name, temperature=0)
    llm_viz = llm.bind_tools([generate_visualization])
    
    response = llm_viz.invoke([HumanMessage(content=prompt)])
    
    if response.tool_calls:
        for tc in response.tool_calls:
            try:
                generate_visualization.invoke(tc['args'])
                filename = tc['args'].get('filename')
                if "![Chart]" not in response.content: 
                     report = report.replace(f"[CHART_NEEDED", f"![Chart](images/{filename})\n[CHART_NEEDED")
            except Exception as e:
                stream_manager.emit("error", f"Viz Error: {e}")

    return {"final_report": report}

# --- 7. NODE 5: PUBLISHER ---
def publisher_node(state: ResearchState):
    content = state["final_report"]
    
    # Notify UI: Formatting
    stream_manager.emit("agent_status", {"agent": "Formatter", "status": "working", "progress": 80, "log": "Formatting Markdown..."})
        # 1. Get task string
    raw_task = state['task']
    
    # 2. Remove characters that are illegal in Windows filenames (\n, \r, ?, *, :, ", <, >, |, /)
    # We use a simple regex to keep only alphanumeric, spaces, hyphens, and underscores
    clean_task = re.sub(r'[^\w\s-]', '', raw_task).strip()
    
    # 3. Replace spaces with underscores and remove newlines just in case
    clean_task = clean_task.replace('\n', '').replace('\r', '').replace(' ', '_')
    
    # 4. Limit length to 50 chars to prevent "File name too long" errors
    final_filename = f"{clean_task[:50]}_Final.md"
    # --- FIX END ---

    # 1. Save MD
    save_research_report.invoke({"content": content, "filename": final_filename})
    
    # 2. Persist DB
    stream_manager.emit("log", "💾 Persisting Database...")
    save_index_to_disk()
    
    # 3. Notify UI: Done
    stream_manager.emit("research_complete", {
        "status": "success",
        "filename": final_filename,
        "report": content
    })
    
    stream_manager.emit("agent_status", {"agent": "Formatter", "status": "idle", "progress": 100, "log": "Done."})
    return {}
# --- 8. BUILD GRAPH ---
workflow = StateGraph(ResearchState)
workflow.add_node("planner", planner_node)
workflow.add_node("researcher", research_node)
workflow.add_node("writer", writer_node)
workflow.add_node("visualizer", visualizer_node)
workflow.add_node("publisher", publisher_node)

workflow.set_entry_point("planner")

def check_progress(state):
    if state["iteration"] < len(state["table_of_contents"]):
        return "researcher"
    return "writer"

workflow.add_edge("planner", "researcher")
workflow.add_conditional_edges("researcher", check_progress)
workflow.add_edge("writer", "visualizer")
workflow.add_edge("visualizer", "publisher")
workflow.add_edge("publisher", END)

app = workflow.compile()

# --- 9. RUNNER WRAPPER ---
def run_research_task(task_query: str, model_id: str = "gemini-1.5-flash"):
    """
    Called by server.py to execute the graph.
    """
    print(f"Starting Multi-Agent Workflow for: {task_query} using {model_id}")
    
    start_time = time.time()  # <--- Start Timer
    
    inputs = {
        "task": task_query, 
        "model_name": model_id
    }
    config = {"recursion_limit": 150}
    
    final_output = None
    for output in app.stream(inputs, config=config):
        final_output = output
        pass
    
    end_time = time.time()    # <--- End Timer
    total_time = end_time - start_time
    
    # Emit final completion event with time
    stream_manager.emit("research_complete", {
        "time": f"{total_time:.2f}",
        "status": "success"
    })
    
    return final_output