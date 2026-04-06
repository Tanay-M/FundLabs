import os
import google.generativeai as genai
from dotenv import load_dotenv

load_dotenv()
genai.configure(api_key=os.getenv("GEMINI_API_KEY"))

try:
    # Try passing tool object
    model = genai.GenerativeModel("gemini-2.5-flash", tools=[{"google_search": {}}])
    response = model.generate_content("What is the current stock price of Apple?")
    print("SUCCESS with object:", response.text)
except Exception as e:
    print("ERROR with object:", e)
