
import asyncio
import httpx
import os
import uuid
from sqlalchemy.orm import Session
from apps.api.database import SessionLocal, engine, Base
from apps.api.models import Paper, PaperSection, SectionType, AvailabilityStatus
from apps.worker.services.tts import TTSService
from bs4 import BeautifulSoup

def test_ingestion(paper_id_str, pdf_url):
    print(f"Starting test ingestion for {pdf_url}")
    db = SessionLocal()
    try:
        paper = db.query(Paper).filter(Paper.id == uuid.UUID(paper_id_str)).first()
        if not paper:
            print("Paper not found in DB")
            return

        # 1. Download
        print("Downloading PDF...")
        resp = httpx.get(pdf_url, follow_redirects=True, timeout=30.0)
        resp.raise_for_status()
        pdf_content = resp.content
        print(f"Downloaded {len(pdf_content)} bytes")

        # 2. Grobid
        print("Sending to GROBID...")
        GROBID_URL = "http://localhost:8070/api/processFulltextDocument"
        files = {'input': ('paper.pdf', pdf_content, 'application/pdf')}
        g_resp = httpx.post(GROBID_URL, files=files, timeout=60.0)
        g_resp.raise_for_status()
        tei_xml = g_resp.text
        print("GROBID Success")

        # 3. Parse
        soup = BeautifulSoup(tei_xml, 'xml')
        abstract_div = soup.find('div', type='abstract')
        abstract_text = abstract_div.get_text(separator=' ', strip=True) if abstract_div else ""
        print(f"Abstract length: {len(abstract_text)}")

        # 4. Save
        paper.abstract_text = abstract_text
        db.query(PaperSection).filter(PaperSection.paper_id == paper.id).delete()
        if abstract_text:
            db.add(PaperSection(
                paper_id=paper.id,
                section_type=SectionType.ABSTRACT,
                content=abstract_text,
                order_index=0
            ))
        
        paper.availability_status = AvailabilityStatus.OPEN
        db.commit()
        print("Text sections saved")

        # 5. Audio
        async def run_tts():
            print("Generating Audio...")
            filename = await TTSService.generate_audio(abstract_text[:500])
            print(f"Audio generated: {filename}")
            
        asyncio.run(run_tts())
        print("Smoke test PASSED")

    except Exception as e:
        print(f"Smoke test FAILED: {e}")
    finally:
        db.close()

if __name__ == "__main__":
    # Ensure tables exist
    Base.metadata.create_all(bind=engine)
    
    # Check if we have any paper
    db = SessionLocal()
    paper = db.query(Paper).first()
    if paper:
        test_ingestion(str(paper.id), paper.oa_url)
    else:
        print("No papers in DB to test with. Run the search first!")
    db.close()
