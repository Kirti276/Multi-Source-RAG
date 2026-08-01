import os
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.base import BaseHTTPMiddleware
from pydantic import BaseModel, Field
from typing import List, Optional
import time
import asyncio
import structlog

from slowapi import Limiter, _rate_limit_exceeded_handler

from slowapi.util import get_remote_address

from slowapi.errors import RateLimitExceeded


from rag import run_rag_pipeline

app = FastAPI(title="BrowserGPT Backend", description="Simple RAG backend for Chrome Extension")

# Observability setup
logger = structlog.get_logger()

class LimitUploadSizeMiddleware(BaseHTTPMiddleware):
    def __init__(self, app, max_upload_size: int):
        super().__init__(app)
        self.max_upload_size = max_upload_size

    async def dispatch(self, request: Request, call_next):
        if request.method == "POST":
            content_length = request.headers.get("content-length")
            if content_length and int(content_length) > self.max_upload_size:
                logger.warning("payload_too_large_rejected", size=int(content_length), ip=request.client.host)
                return JSONResponse(status_code=413, content={"detail": "Payload Too Large: Exceeds maximum 2MB limit."})
        return await call_next(request)

# Rate limiter and Payload limits setup
app.add_middleware(LimitUploadSizeMiddleware, max_upload_size=2_000_000)
limiter = Limiter(key_func=get_remote_address)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# Configure CORS so Chrome Extension can call the API directly
allowed_origins = os.getenv("ALLOWED_ORIGINS", "*").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.middleware("http")
async def add_process_time_header(request: Request, call_next):
    start_time = time.time()
    response = await call_next(request)
    process_time = time.time() - start_time
    logger.info("request_processed", 
                method=request.method,
                url=str(request.url),
                process_time=f"{process_time:.4f}s",
                client_ip=request.client.host)
    return response

class ChatRequest(BaseModel):
    content: str = Field(..., max_length=1_000_000, description="The context extracted from the active browser tab")
    question: str = Field(..., max_length=2000, description="The user's query about the page content")
    session_id: Optional[str] = Field(default="default", max_length=100, description="Session ID for conversational memory")

class ChatResponse(BaseModel):
    answer: str = Field(..., description="The generated response based only on the context")
    sources: Optional[List[str]] = Field(default=[], description="Source snippets retrieved from context")

@app.post("/chat", response_model=ChatResponse)
@limiter.limit("5/minute")
async def chat(request: Request, body: ChatRequest):
    if not body.content.strip():
        logger.warning("empty_content_received", session_id=body.session_id)
        raise HTTPException(status_code=400, detail="Page content is empty. Cannot perform RAG.")
    
    if not body.question.strip():
        logger.warning("empty_question_received", session_id=body.session_id)
        raise HTTPException(status_code=400, detail="Question is empty.")
        
    try:
        logger.info("starting_rag_pipeline", session_id=body.session_id, question=body.question)
        result = await asyncio.to_thread(
            run_rag_pipeline,
            body.content,
            body.question,
            body.session_id
        )
        logger.info("rag_pipeline_success", session_id=body.session_id)
        return ChatResponse(
            answer=result["answer"],
            sources=result.get("sources", [])
        )
    except ValueError as val_err:
        # e.g., missing API Token
        logger.error("rag_value_error", error=str(val_err))
        raise HTTPException(status_code=400, detail=str(val_err))
    except Exception as e:
        # General internal error
        logger.error("rag_internal_error", error=str(e))
        raise HTTPException(status_code=500, detail=f"Error processing RAG pipeline: {str(e)}")

@app.get("/health")
async def health_check():
    """Simple health check endpoint for frontend connection status."""
    huggingfacehub_api_token = os.getenv("HUGGINGFACEHUB_API_TOKEN")
    has_token = bool(huggingfacehub_api_token)
    
    return {
        "status": "ok",
        "api_token_configured": has_token
    }

if __name__ == "__main__":
    import uvicorn
    # Start on port 8000
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
