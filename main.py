from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from typing import List, Optional
from fund_manager import FundManager
from pydantic import BaseModel
from google.oauth2 import id_token
from google.auth.transport import requests
import os
import google.generativeai as genai
from dotenv import load_dotenv
from backtest_api import router as portfolio_router
from stock_api import router as stock_router
from api_observability import install_observability
from portfolio_services import get_services
import logging

# Load the environment variables
load_dotenv()

genai.configure(api_key=os.getenv("GEMINI_API_KEY"))

# Initialize FastAPI app
app = FastAPI(title="Mutual Fund Analysis API")
app.include_router(portfolio_router)
app.include_router(stock_router)
install_observability(app)
logging.basicConfig(level=logging.INFO, format='%(message)s')
logging.getLogger('azure').setLevel(logging.WARNING)
logging.getLogger('httpx').setLevel(logging.WARNING)

# Setup CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(","),
    allow_credentials=True,
    allow_methods=["*"],  # Allows all methods
    allow_headers=["*"],  # Allows all headers
)

# Initialize FundManager
# We instantiate it once so the DB connection/checks happen on startup
fm = FundManager()


@app.get("/health")
def health(services=Depends(get_services)):
    services.objects.read("health")
    return {"status": "ok", "snapshot_storage": type(services.objects).__name__}

GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID")

class GoogleToken(BaseModel):
    token: str

class AiMessage(BaseModel):
    role: str
    content: str
    
class AiRequest(BaseModel):
    messages: List[AiMessage] = []

@app.post("/auth/google")
def verify_google_oauth(token_data: GoogleToken):
    try:
        idinfo = id_token.verify_oauth2_token(token_data.token, requests.Request(), GOOGLE_CLIENT_ID)
        return {
            "name": idinfo.get("name"),
            "email": idinfo.get("email"),
            "picture": idinfo.get("picture"),
            "sub": idinfo.get("sub")
        }
    except ValueError as e:
        raise HTTPException(status_code=401, detail=f"Invalid token: {str(e)}")

@app.get("/")
def read_root():
    return {"message": "Welcome to the Mutual Fund Analysis API. Use /search or /compare endpoints."}

@app.get("/search")
def search_funds(
    q: str = Query(..., description="Search keyword for the fund"),
    filter: Optional[str] = Query(None, description="Filter type e.g., 'Direct Growth', 'Regular'")
):
    """
    Search for mutual funds by name.
    """
    try:
        results = fm.search_funds(q, filter_type=filter)
        return results
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/compare")
def compare_funds(
    codes: List[str] = Query(..., description="List of scheme codes to analyze"),
    years: float = Query(3.0, description="Rolling return period in years"),
    benchmark: float = Query(0.06, description="Benchmark return rate (e.g., 0.06 for 6%)")
):
    """
    Analyze and compare funds with rolling return statistics.
    """
    if years <= 0.5:
        raise HTTPException(status_code=400, detail="Years must be greater than 0.5")
    
    try:
        stats = fm.get_rolling_return_stats(codes, years=years, benchmark_rate=benchmark)
        if not stats:
            raise HTTPException(status_code=404, detail="No data found for the provided scheme codes")
        return stats
    except Exception as e:
        # In a real app, we might want to log this error
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/analyze-fund")
def analyze_fund(payload: AiRequest):
    if not payload.messages:
        raise HTTPException(status_code=400, detail="Messages array cannot be empty")
        
    try:
        model = genai.GenerativeModel("gemini-2.5-flash")
        
        # Load all history except the very last newly requested message
        history = [
            {"role": "user" if m.role == "user" else "model", "parts": [m.content]}
            for m in payload.messages[:-1]
        ]
        
        chat = model.start_chat(history=history)
        
        latest_msg = payload.messages[-1].content
        response = chat.send_message(latest_msg)
        
        return {"response": response.text}
            
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Run with: uvicorn main:app --reload
