from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session
from typing import List, Optional
from pydantic import BaseModel
from apps.api.database import get_db
from apps.api.models import Paper, AvailabilityStatus
from apps.api.services.openalex import OpenAlexClient
from apps.worker.tasks import ingest_paper
import uuid
import os
from pathlib import Path

router = APIRouter()
openalex = OpenAlexClient()

class PaperDTO(BaseModel):
    id: Optional[uuid.UUID] = None
    external_id: str
    title: str
    authors: List[str]
    year: Optional[int]
    venue: Optional[str]
    oa_url: Optional[str]
    availability_status: str
    
    # Simple check if audio exists (any section has audio_url)
    has_audio: bool = False
    first_audio_url: Optional[str] = None

    class Config:
        from_attributes = True

@router.get("/feed", response_model=List[PaperDTO])
async def get_feed(db: Session = Depends(get_db)):
    # minimal "feed" - just recent papers in DB or default search
    # For MVP, let's just default to a search if DB is empty, or return DB papers
    papers = db.query(Paper).limit(20).all()
    
    results = []
    for paper in papers:
        has_audio = any(s.audio_url for s in paper.sections)
        first_audio = next((s.audio_url for s in paper.sections if s.audio_url), None)
        dto = PaperDTO.model_validate(paper)
        dto.has_audio = has_audio
        dto.first_audio_url = first_audio
        results.append(dto)
        
    return results

@router.get("/search", response_model=List[PaperDTO])
async def search_papers(q: str, db: Session = Depends(get_db)):
    # 1. Search OpenAlex
    print(f"DEBUG: Searching OpenAlex for query: {q}")
    results = await openalex.search_works(q)
    print(f"DEBUG: Found {len(results)} results")
    
    dtos = []
    for res in results:
        # Check if exists in DB
        existing = db.query(Paper).filter(Paper.external_id == res["external_id"]).first()
        if existing:
            dtos.append(existing)
        else:
            # Create transient Paper object (persisted only if user interacts, or we can persist now)
            # Let's persist now to have an ID for ingestion
            new_paper = Paper(
                external_id=res["external_id"],
                title=res["title"],
                authors=res["authors"],
                year=res["year"],
                venue=res["venue"],
                oa_url=res["oa_url"],
                abstract_text=res["abstract_text"], # might be partial
                availability_status=AvailabilityStatus.CLOSED
            )
            db.add(new_paper)
            db.commit()
            db.refresh(new_paper)
            dtos.append(new_paper)
    
    # Hydrate DTOs with audio status manually (since it's a computed transient field not on the model directly in this simplistic DTO)
    # Actually, we can just map it.
    final_results = []
    for paper in dtos:
        # Check sections
        # This N+1 query is bad for production but fine for MVP.
        # Ideally we join.
        has_audio = any(s.audio_url for s in paper.sections)
        first_audio = next((s.audio_url for s in paper.sections if s.audio_url), None)
        
        dto = PaperDTO.model_validate(paper)
        dto.has_audio = has_audio
        dto.first_audio_url = first_audio
        final_results.append(dto)

    return final_results

@router.post("/{paper_id}/ingest")
async def trigger_ingest(paper_id: uuid.UUID, db: Session = Depends(get_db)):
    paper = db.query(Paper).filter(Paper.id == paper_id).first()
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found")
        
    if not paper.oa_url:
        raise HTTPException(status_code=400, detail="No OA URL available for this paper")
        
    # Trigger Celery task
    task = ingest_paper.delay(str(paper.id), paper.oa_url)
    
    return {"status": "ingestion_started", "task_id": task.id}

@router.delete("/{paper_id}/audio")
async def delete_paper_audio(paper_id: uuid.UUID, db: Session = Depends(get_db)):
    paper = db.query(Paper).filter(Paper.id == paper_id).first()
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found")
    
    # Base audio directory - match TTS service
    audio_dir = Path(os.getcwd()) / "apps" / "web" / "public" / "audio"
    
    deleted_count = 0
    for section in paper.sections:
        if section.audio_url:
            # audio_url is just the filename (e.g. "uuid.mp3") based on tts.py
            file_path = audio_dir / section.audio_url
            try:
                if file_path.exists():
                    os.remove(file_path)
                    deleted_count += 1
            except Exception as e:
                print(f"Error deleting file {file_path}: {e}")
            
            # Clear from DB
            section.audio_url = None
    
    db.commit()
    
    return {
        "status": "success",
        "message": f"Deleted {deleted_count} audio files and cleared database records.",
        "paper_id": str(paper_id)
    }
