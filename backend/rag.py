import hashlib
import os
import urllib.parse
import io
import requests
import pdfplumber
from youtube_transcript_api import YouTubeTranscriptApi
from typing import Dict, Any, List, Optional
from dotenv import load_dotenv
from langchain_text_splitters import RecursiveCharacterTextSplitter

from langchain_community.vectorstores import FAISS
from langchain_huggingface import HuggingFaceEmbeddings, HuggingFaceEndpoint, ChatHuggingFace
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_core.output_parsers import StrOutputParser
from langchain_community.chat_message_histories import SQLChatMessageHistory
from langchain_core.runnables.history import RunnableWithMessageHistory
from langchain_classic.retrievers import EnsembleRetriever
from langchain_community.retrievers import BM25Retriever
from langchain_classic.retrievers import ContextualCompressionRetriever
from langchain_classic.retrievers.document_compressors import CrossEncoderReranker
from langchain_community.cross_encoders import HuggingFaceCrossEncoder

# Load environment variables
load_dotenv()

# We cache the vector store and its source content hash to prevent rebuilding FAISS for every question on the same page
_cached_hash = None
_cached_retriever = None

# Lazy load embeddings and LLM to avoid loading them if backend starts without keys, or for health checks
_embeddings = None
_llm = None

def get_embeddings():
    global _embeddings
    if _embeddings is None:
        # Defaulting to a small, fast, standard sentence transformer model
        _embeddings = HuggingFaceEmbeddings(
            model_name="sentence-transformers/all-MiniLM-L6-v2"
        )
    return _embeddings

def get_llm():
    global _llm

    if _llm is None:
        repo_id = os.getenv(
            "HUGGINGFACE_REPO_ID",
            "deepseek-ai/DeepSeek-V4-Flash"
        )

        huggingfacehub_api_token = os.getenv(
            "HUGGINGFACEHUB_API_TOKEN"
        )

        if not huggingfacehub_api_token:
            raise ValueError(
                "HUGGINGFACEHUB_API_TOKEN environment variable is missing."
            )

        print("=" * 50)
        print("MODEL =", repo_id)
        print("TOKEN FOUND =", bool(huggingfacehub_api_token))
        print("=" * 50)

        endpoint = HuggingFaceEndpoint(
            repo_id=repo_id,
            huggingfacehub_api_token=huggingfacehub_api_token,
            max_new_tokens=512,
            temperature=0.1,
            top_p=0.95
        )

        _llm = ChatHuggingFace(llm=endpoint)

    return _llm
def compute_hash(text: str) -> str:
    """Computes SHA-256 hash of the input text."""
    return hashlib.sha256(text.encode("utf-8")).hexdigest()

def is_pdf_source(content: str) -> bool:
    """Checks if the content is a URL or file path pointing to a PDF file."""
    content_lower = content.lower().strip()
    if content_lower.startswith("http://") or content_lower.startswith("https://") or content_lower.startswith("file:///"):
        # Strip query parameters if any
        path = content_lower.split("?")[0]
        if path.endswith(".pdf"):
            return True
    return False

def extract_text_from_pdf(pdf_source: str) -> str:
    """Downloads or opens a PDF file and extracts its text contents using pdfplumber."""
    pdf_source_clean = pdf_source.strip()
    
    if pdf_source_clean.startswith("http://") or pdf_source_clean.startswith("https://"):
        print(f"Downloading online PDF: {pdf_source_clean}")
        response = requests.get(pdf_source_clean, timeout=15)
        response.raise_for_status()
        pdf_file = io.BytesIO(response.content)
    elif pdf_source_clean.startswith("file:///"):
        # Local file URL, convert to system file path
        # file:///C:/path/to/file.pdf -> C:/path/to/file.pdf
        raw_path = pdf_source_clean[8:]
        decoded_path = urllib.parse.unquote(raw_path)
        if len(decoded_path) > 2 and decoded_path[0] == '/' and decoded_path[2] == ':':
            decoded_path = decoded_path[1:]
        print(f"Reading local PDF file: {decoded_path}")
        pdf_file = open(decoded_path, "rb")
    else:
        print(f"Reading local PDF file: {pdf_source_clean}")
        pdf_file = open(pdf_source_clean, "rb")

    try:
        text_content = []
        with pdfplumber.open(pdf_file) as pdf:
            for i, page in enumerate(pdf.pages):
                page_text = page.extract_text()
                if page_text:
                    text_content.append(page_text)
                else:
                    print(f"Warning: page {i+1} has no extractable text.")
        
        extracted = "\n\n".join(text_content)
        print(f"Extracted {len(extracted)} characters of text from PDF.")
        return extracted
    finally:
        if hasattr(pdf_file, "close"):
            pdf_file.close()

def is_youtube_source(content: str) -> bool:
    """Checks if the content is a YouTube URL."""
    content_lower = content.lower().strip()
    return "youtube.com/watch" in content_lower or "youtu.be/" in content_lower

def extract_youtube_video_id(url: str) -> Optional[str]:
    """Extracts the video ID from a YouTube URL."""
    parsed = urllib.parse.urlparse(url.strip())
    if 'youtube.com' in parsed.netloc:
        query_params = urllib.parse.parse_qs(parsed.query)
        v_param = query_params.get('v')
        if v_param:
            return v_param[0]
    elif 'youtu.be' in parsed.netloc:
        path = parsed.path.strip('/')
        return path.split('/')[0]
    return None

def extract_youtube_transcript(url: str) -> str:
    """Extracts the video ID from the YouTube URL and retrieves the transcript."""
    video_id = extract_youtube_video_id(url)
    if not video_id:
        raise ValueError("Could not extract a valid YouTube video ID from the URL.")
    
    try:
        transcript = YouTubeTranscriptApi().fetch(video_id)
        full_text = " ".join([item.text for item in transcript])
        return full_text
    except Exception as e:
        raise ValueError(f"Could not retrieve transcript for this YouTube video: {str(e)}")

def get_retriever(content: str):
    """
    Checks if the content is already vectorized in the cache. 
    If not, splits the content, creates new embeddings, and builds a FAISS index.
    """
    global _cached_hash, _cached_retriever
    
    if not content.strip():
        raise ValueError("Content cannot be empty.")

    content_hash = compute_hash(content)
    
    if _cached_hash == content_hash and _cached_retriever is not None:
        print("Reusing cached FAISS index...")
        return _cached_retriever

    print("Content changed or not cached. Building new FAISS index...")
    
    # Extract actual text (if content is a PDF URL or file path, or YouTube video link)
    actual_text = content
    if is_pdf_source(content):
        actual_text = extract_text_from_pdf(content)
        if not actual_text.strip():
            raise ValueError("Extracted text from PDF is empty.")
    elif is_youtube_source(content):
        actual_text = extract_youtube_transcript(content)
        if not actual_text.strip():
            raise ValueError("Extracted YouTube transcript is empty.")

    # 1. Splitter -> Chunks
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=1000,
        chunk_overlap=200
    )
    chunks = splitter.split_text(actual_text)
    
    if not chunks:
        chunks = [actual_text] # Fallback in case content is smaller than chunk size or doesn't split
        
    # Determine dynamic top_k depending on routing
    use_reranking = os.getenv("ENABLE_RERANKING", "true").lower() == "true"
    base_k = 20 if use_reranking else 5

    # 2. Dense Embeddings -> FAISS Retriever
    embeddings_model = get_embeddings()
    vectorstore = FAISS.from_texts(chunks, embeddings_model)
    faiss_retriever = vectorstore.as_retriever(search_kwargs={"k": base_k})
    
    # 3. Sparse Retriever (BM25) -> Fusion
    try:
        bm25_retriever = BM25Retriever.from_texts(chunks)
        bm25_retriever.k = base_k
        # Combine dense and sparse retrievers (uses Reciprocal Rank Fusion)
        base_retriever = EnsembleRetriever(
            retrievers=[faiss_retriever, bm25_retriever],
            weights=[0.5, 0.5]
        )
    except Exception as e:
        print(f"Warning: BM25 failure: {e}. Falling back to FAISS dense retrieval only.")
        base_retriever = faiss_retriever
        
    # 4. Cross Encoder Re-ranking
    if use_reranking:
        print("Enabling Cross-Encoder Re-ranking...")
        model = HuggingFaceCrossEncoder(model_name="cross-encoder/ms-marco-MiniLM-L-6-v2")
        compressor = CrossEncoderReranker(model=model, top_n=5)
        retriever = ContextualCompressionRetriever(
            base_compressor=compressor,
            base_retriever=base_retriever
        )
    else:
        retriever = base_retriever
    
    # Update cache
    _cached_hash = content_hash
    _cached_retriever = retriever
    
    return retriever

def get_session_history(session_id: str):
    return SQLChatMessageHistory(session_id, connection="sqlite:///memory.db")

def run_rag_pipeline(content: str, question: str, session_id: str = "default") -> Dict[str, Any]:
    """
    Executes the standard RAG pipeline:
    Retriever -> Format Context -> Prompt (with history) -> LLM -> Parser -> Answer + Source snippets
    """
    # Get the vector store retriever (cached or newly built)
    retriever = get_retriever(content)
    
    # Retrieve top documents
    docs = retriever.invoke(question)
    
    # Extract page content for context and sources list
    context = "\n\n".join([doc.page_content for doc in docs])
    sources = [doc.page_content for doc in docs]
    
    # Define Prompt using ChatPromptTemplate
    prompt = ChatPromptTemplate.from_messages([
        ("system", "You are a helpful assistant. Answer only from the provided context. If the context is insufficient, say you don't know. Do not make up answers.\n\nContext:\n{context}"),
        MessagesPlaceholder(variable_name="history"),
        ("human", "{question}")
    ])
    
    # LLM and Parser
    llm = get_llm()
    parser = StrOutputParser()
    
    # Chain: prompt -> model -> parser
    chain = prompt | llm | parser

    # Wrap chain with history
    with_history = RunnableWithMessageHistory(
        chain,
        get_session_history,
        input_messages_key="question",
        history_messages_key="history"
    )
    
    # Run the chain
    answer = with_history.invoke(
        {"context": context, "question": question},
        config={"configurable": {"session_id": session_id}}
    )
    
    return {
        "answer": answer,
        "sources": sources
    }
