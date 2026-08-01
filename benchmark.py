import time
import os
import sys

# Add backend to path so we can import rag
sys.path.append(os.path.join(os.path.dirname(__file__), "backend"))
from rag import run_rag_pipeline

content = 'Docker is a set of platform as a service products that use OS-level virtualization to deliver software in packages called containers. Containers are isolated from one another and bundle their own software, libraries and configuration files; they can communicate with each other through well-defined channels.'
question = 'What are containers?'

start = time.time()
result = run_rag_pipeline(content, question)
end = time.time()

print(f'Average response time: {end - start:.2f} seconds')
