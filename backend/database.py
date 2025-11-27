import os
from llama_index.core import Document, VectorStoreIndex, Settings, StorageContext, load_index_from_storage
from llama_index.embeddings.google_genai import GoogleGenAIEmbedding
from llama_index.llms.gemini import Gemini
from llama_index.retrievers.bm25 import BM25Retriever
from llama_index.core.retrievers import QueryFusionRetriever
from llama_index.core.node_parser import SentenceSplitter
from llama_index.core.retrievers.fusion_retriever import FUSION_MODES

# --- CONFIGURATION ---
PERSIST_DIR = "./storage"
os.environ["GOOGLE_API_KEY"] = 'YOUR-API-KEY'


try:
    Settings.embed_model = GoogleGenAIEmbedding(model_name="models/text-embedding-004")

    # Settings.embed_model = GeminiEmbedding(model_name="models/embedding-001")
    # Settings.embed_model = GoogleGenAIEmbedding(model_name="models/text-embedding-004")
    Settings.llm = Gemini(model="models/gemini-2.5-flash-lite", temperature=0)
except Exception as e:
    print(f"Warning: Could not load Gemini Models. Error: {e}")

def get_or_create_index():
    if os.path.exists(PERSIST_DIR) and os.listdir(PERSIST_DIR):
        try:
            # print("   [DB] Loading existing index...") # Commented out to reduce noise
            storage_context = StorageContext.from_defaults(persist_dir=PERSIST_DIR)
            return load_index_from_storage(storage_context)
        except Exception:
            return VectorStoreIndex.from_documents([])
    else:
        return VectorStoreIndex.from_documents([])

# Initialize ONCE
GLOBAL_INDEX = get_or_create_index()



def add_to_vector_db(text: str, metadata: dict):
    """
    Adds document to IN-MEMORY index. 
    Splits large text into chunks to prevent Google API 500 Errors.
    """
    url = metadata.get('source', 'unknown')
    
    # 1. Create the base Document
    doc = Document(text=text, metadata=metadata)
    doc.id_ = url  
    
    try:
        # Remove existing version if it exists
        GLOBAL_INDEX.delete_ref_doc(url, delete_from_docstore=True)
    except:
        pass
    splitter = SentenceSplitter(chunk_size=1024, chunk_overlap=200)
    nodes = splitter.get_nodes_from_documents([doc])

    # 3. Insert the smaller nodes
    GLOBAL_INDEX.insert_nodes(nodes)
    
    # print(f"   [DB] Buffered: {url} ({len(nodes)} chunks)")




def save_index_to_disk():
    """
    Call this ONLY after a batch of scraping is done.
    """
    print("   [DB] 💾 Saving Index to Disk...")
    GLOBAL_INDEX.storage_context.persist(persist_dir=PERSIST_DIR)

def get_raw_context(query_text: str, k=5):
    # ... (Keep your existing retrieval logic here) ...
    # Same as before
    all_nodes = list(GLOBAL_INDEX.docstore.docs.values())
    if not all_nodes: return "Database empty."
    
    vector_retriever = GLOBAL_INDEX.as_retriever(similarity_top_k=k)
    bm25_retriever = BM25Retriever.from_defaults(nodes=all_nodes, similarity_top_k=k)
    fusion_retriever = QueryFusionRetriever(
        [vector_retriever, bm25_retriever],
        similarity_top_k=k,
        num_queries=1, 
        mode=FUSION_MODES.RECIPROCAL_RANK,
        use_async=False,
        llm=Settings.llm, 
    )
    nodes = fusion_retriever.retrieve(query_text)
    context_string = ""
    for node in nodes:
        source = node.metadata.get('source', 'Unknown')
        text = node.text.replace("\n", " ")
        context_string += f"\n--- SOURCE: {source} ---\nCONTENT: {text[:2500]}...\n" 
    return context_string