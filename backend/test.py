import dotenv
# pyrefly: ignore [missing-import]
from langchain_huggingface import ChatHuggingFace, HuggingFaceEndpoint

llm = HuggingFaceEndpoint(
    repo_id="deepseek-ai/DeepSeek-V4-Flash",
    task="conversational"
)

model = ChatHuggingFace(llm=llm)

print(model.invoke("What is AI?"))