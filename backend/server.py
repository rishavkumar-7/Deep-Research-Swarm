import os
import uvicorn
import asyncio
import threading
from fastapi import FastAPI, UploadFile, File, Request, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

# --- IMPORTS ---
# Ensure these files exist in the same directory:
# main.py, stream_manager.py, pdf_generator.py, database.py
from main import run_research_task
from stream_manager import stream_manager
# from pdf_generator import generate_pdf_report
from database import add_to_vector_db, get_raw_context
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_core.messages import HumanMessage, SystemMessage, AIMessage

app = FastAPI()

# --- CORS CONFIGURATION ---
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all origins for development (React runs on localhost:5173)
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- STATIC FILES ---
# This serves the 'research_reports' folder so images/PDFs can be accessed directly if needed
if not os.path.exists("research_reports"):
    os.makedirs("research_reports")
app.mount("/reports", StaticFiles(directory="research_reports"), name="reports")

# --- DATA MODELS ---
class ChatRequest(BaseModel):
    message: str
    model_id: str = "gemini-2.5-flash"
    history: list = []

# --- ENDPOINTS ---

@app.get("/health")
def health_check():
    """Simple health check to verify server is running."""
    return {"status": "ok"}

@app.post("/chat")
async def simple_chat(request: ChatRequest):
    """
    Standard Chat endpoint (No Deep Research).
    Uses the selected model to answer based on conversation history.
    """
    try:
        # Map frontend model IDs to actual Gemini model names
        model_map = {
            "gemini-2.5-pro": "gemini-2.5-pro",
            "gemini-2.5-flash": "gemini-2.5-flash", 
            "gemini-lite": "gemini-2.5-flash-lite",
        }
        target_model = model_map.get(request.model_id, "gemini-2.5-flash")
        
        # Initialize LLM
        llm = ChatGoogleGenerativeAI(model=target_model, temperature=0.7)
        
        # Reconstruct the conversation history CORRECTLY
        messages = []
        
        # Only include the last 5 exchanges to avoid context confusion
        recent_history = request.history[-10:] if len(request.history) > 10 else request.history
        
        for msg in recent_history:
            if msg['role'] == 'user':
                messages.append(HumanMessage(content=msg['content']))
            elif msg['role'] == 'assistant':
                # Use AIMessage instead of SystemMessage for assistant responses
                messages.append(AIMessage(content=msg['content']))
            
        # Add the latest user message
        messages.append(HumanMessage(content=request.message))
        
        # Generate response
        response = llm.invoke(messages)
        return {"response": response.content}
        
    except Exception as e:
        print(f"Chat Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))
    
@app.get("/stream_chat")
async def stream_chat(message: str, model_id: str):
    """
    The Deep Research Streaming Endpoint (SSE).
    Connects the React EventSource to the Python Agent Workflow.
    """
    def event_generator():
        # 1. Start Research in a separate thread to avoid blocking the API
        thread = threading.Thread(
            target=run_research_task, 
            args=(message, model_id)
        )
        thread.start()
        
        # 2. Yield events from the global stream_manager queue
        for event in stream_manager.get_events():
            yield event
            
            # Stop if the research thread is dead and no events are left
            if not thread.is_alive() and stream_manager.event_queue.empty():
                break

    return StreamingResponse(event_generator(), media_type="text/event-stream")

# @app.get("/download_pdf")
# async def download_pdf(filename: str):
#     """
#     Converts the generated Markdown report to PDF on the fly and downloads it.
#     Triggered by the 'Download PDF' button in React.
#     """
#     try:
#         report_dir = "research_reports"
#         md_path = os.path.join(report_dir, filename)
        
#         if not os.path.exists(md_path):
#             raise HTTPException(status_code=404, detail="Report not found")
            
#         # Read the Markdown content
#         with open(md_path, "r", encoding="utf-8") as f:
#             content = f.read()
            
#         # Generate a clean title from the filename
#         title = filename.replace("_Final.md", "").replace("_", " ")
        
#         # Convert to PDF using the helper module
#         pdf_filename = generate_pdf_report(title, content, filename)
#         pdf_path = os.path.join(report_dir, pdf_filename)
        
#         # Return the file to the browser
#         return FileResponse(pdf_path, media_type='application/pdf', filename=pdf_filename)
        
#     except Exception as e:
#         print(f"PDF Generation Error: {e}")
#         raise HTTPException(status_code=500, detail=str(e))

@app.post("/upload")
async def upload_file(file: UploadFile = File(...)):
    """
    Handle PDF uploads. Saves the file and (optionally) triggers indexing.
    """
    try:
        # 1. Save temp file
        file_location = f"temp_{file.filename}"
        with open(file_location, "wb+") as file_object:
            file_object.write(file.file.read())
            
        # 2. (Optional) Parse & Index immediately
        from pdfHandler import scrape_pdf_content
        text = scrape_pdf_content(file_location)
        add_to_vector_db(text, {"source": file.filename, "type": "uploaded_doc"})
        
        return {"info": f"File '{file.filename}' uploaded successfully."}
    except Exception as e:
        return {"error": str(e)}

if __name__ == "__main__":
    # Run the server on localhost:8000
    uvicorn.run(app, host="0.0.0.0", port=8000)