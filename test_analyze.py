import requests

res = requests.post("http://127.0.0.1:8000/api/analyze-fund", json={
    "fund_details": {
        "fund_name": "test",
        "amc_name": "test",
        "category": "test",
        "rolling_return_3y": 0.0,
        "probability_of_loss": 0.0,
        "beat_benchmark_prob": 0.0
    },
    "messages": []
})

print("STATUS:", res.status_code)
print("BODY:", res.text)
