from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from apps.api.database import engine, Base
from apps.api.routers import papers

# Create tables (for MVP - usually rely on Alembic)
Base.metadata.create_all(bind=engine)

app = FastAPI(title="Research Audio App")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # For MVP, allow all. In prod, use ["http://localhost:3000"]
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(papers.router, prefix="/api/v1/papers", tags=["papers"])

@app.get("/")
def read_root():
    return {"status": "ok", "message": "Research Audio API is running"}

@app.get("/health")
def health_check():
    return {"status": "healthy"}
