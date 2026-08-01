import os
import sys
from dotenv import load_dotenv
from rag import is_youtube_source, extract_youtube_video_id, extract_youtube_transcript, run_rag_pipeline

# Configure stdout encoding for Windows console to handle unicode/music symbols
if sys.platform.startswith('win'):
    sys.stdout.reconfigure(encoding='utf-8')

# Load environment variables
load_dotenv()

def test_youtube_helpers():
    print("--- Testing YouTube Helper Functions ---")
    urls = [
        "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        "https://youtu.be/dQw4w9WgXcQ",
        "https://m.youtube.com/watch?v=dQw4w9WgXcQ&t=10s",
    ]
    for url in urls:
        is_yt = is_youtube_source(url)
        vid_id = extract_youtube_video_id(url)
        print(f"URL: {url}")
        print(f"  is_youtube_source: {is_yt}")
        print(f"  video_id: {vid_id}")
        assert is_yt == True
        assert vid_id == "dQw4w9WgXcQ"
    print("Helpers test passed successfully!\n")

def test_youtube_rag():
    print("--- Testing YouTube RAG Pipeline ---")
    # Rick Astley - Never Gonna Give You Up (which has auto-captions)
    url = "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
    question = "What song or lyrics are mentioned in this video?"
    
    print(f"Testing RAG with YouTube URL: {url}")
    print(f"Question: {question}")
    
    try:
        # Check transcript extraction first
        transcript = extract_youtube_transcript(url)
        print(f"Extracted {len(transcript)} characters of transcript.")
        print(f"Sample transcript: {transcript[:200]}...")
        
        # Run full pipeline
        result = run_rag_pipeline(url, question)
        print("\n--- Pipeline Result ---")
        print(f"Answer: {result['answer']}")
        print("\n--- Retrieved Sources (Snippets) ---")
        for i, src in enumerate(result.get("sources", [])):
            print(f"Source #{i+1}: {src[:150]}...")
            
    except Exception as e:
        print(f"Error running pipeline: {e}")

if __name__ == "__main__":
    test_youtube_helpers()
    test_youtube_rag()
