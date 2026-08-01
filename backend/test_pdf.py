import os
from dotenv import load_dotenv
from rag import run_rag_pipeline

# Load environment variables
load_dotenv()

def test_pdf_rag():
    # Public sample PDF URL (W3C dummy PDF)
    pdf_url = "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf"
    question = "What is the title or content of this document?"
    
    print(f"Testing PDF RAG pipeline with URL: {pdf_url}")
    print(f"Question: {question}")
    
    try:
        # Run the pipeline
        result = run_rag_pipeline(pdf_url, question)
        
        print("\n--- Pipeline Result ---")
        print(f"Answer: {result['answer']}")
        print("\n--- Retrieved Sources (Snippets) ---")
        for i, src in enumerate(result.get("sources", [])):
            print(f"Source #{i+1}: {src[:150]}...")
            
    except Exception as e:
        print(f"\nError running pipeline: {e}")

if __name__ == "__main__":
    test_pdf_rag()
