import requests

payload = {
    "messages": [
        {"role": "user", "content": "Analyze my mutual fund."}
    ]
}

response = requests.post("http://localhost:8000/api/analyze-fund", json=payload)
print(f"STATUS HTTP: {response.status_code}")
print(f"BODY: {response.text}")
