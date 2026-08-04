import os
import joblib
import pandas as pd
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

# Base directory setup to fix working directory issues on cloud servers
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(BASE_DIR, "room_type_prediction_model.pkl")

app = FastAPI(
    title="Room Type Prediction API",
    version="1.0.0",
    description="Predict Airbnb Room Type"
)

# Enable CORS for cross-origin flexibility
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load machine learning model with explicit path
model = joblib.load(MODEL_PATH)

# Serve root static assets (style.css, script.js)
app.mount("/static", StaticFiles(directory=BASE_DIR), name="static")

COLUMNS = [
    "neighbourhood_group",
    "neighbourhood",
    "latitude",
    "longitude",
    "price",
    "minimum_nights",
    "number_of_reviews",
    "reviews_per_month",
    "calculated_host_listings_count",
    "availability_365",
]

class Features(BaseModel):
    neighbourhood_group: str = Field(...)
    neighbourhood: str = Field(...)
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    price: float = Field(..., gt=0)
    minimum_nights: int = Field(..., ge=1)
    number_of_reviews: int = Field(..., ge=0)
    reviews_per_month: float = Field(..., ge=0)
    calculated_host_listings_count: int = Field(..., ge=0)
    availability_365: int = Field(..., ge=0, le=365)


@app.get("/")
def home():
    return FileResponse(os.path.join(BASE_DIR, "index.html"))


@app.get("/style.css")
def get_css():
    return FileResponse(os.path.join(BASE_DIR, "style.css"))


@app.get("/script.js")
def get_js():
    return FileResponse(os.path.join(BASE_DIR, "script.js"))


@app.post("/predict")
def predict(data: Features):
    df = pd.DataFrame([data.model_dump()])
    df = df[COLUMNS]

    prediction = model.predict(df)[0]
    probability = model.predict_proba(df)[0]
    classes = model.classes_

    probabilities = {
        str(cls): float(prob)
        for cls, prob in zip(classes, probability)
    }

    return {
        "prediction": prediction,
        "probabilities": probabilities
    }

if __name__ == "__main__":
    import uvicorn
    port = int(os.environ.get("PORT", 8000))
    uvicorn.run(app, host="0.0.0.0", port=port)