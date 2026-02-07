import httpx
import os
from .main import celery_app
from apps.api.database import SessionLocal
from apps.api.models import Paper, PaperSection, SectionType, AvailabilityStatus
from grobid_client.grobid_client import GrobidClient
from bs4 import BeautifulSoup
import uuid

# Initialize Grobid (assuming it's running in docker at 'grobid')
# In docker-compose, hostname is 'grobid'
GROBID_HOST = os.getenv("GROBID_HOST", "localhost")
GROBID_PORT = os.getenv("GROBID_PORT", "8070")

@celery_app.task(bind=True, max_retries=3)
def ingest_paper(self, paper_id_str: str, pdf_url: str):
    db = SessionLocal()
    try:
        paper = db.query(Paper).filter(Paper.id == uuid.UUID(paper_id_str)).first()
        if not paper:
            return {"status": "failed", "error": "Paper not found"}

        # 1. Download PDF
        try:
            # Add User-Agent to avoid 403s from some publishers
            headers = {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
            }
            response = httpx.get(pdf_url, headers=headers, follow_redirects=True, timeout=30.0)
            response.raise_for_status()
            pdf_content = response.content
        except Exception as e:
            return {"status": "failed", "error": f"Download failed: {str(e)}"}

        # 2. Process with GROBID
        # For simplicity in MVP, we might just use the requests API directly if the python client is complex 
        # to configure without a config file.
        # Let's try direct API call for simplicity and strict control.
        
        files = {'input': ('paper.pdf', pdf_content, 'application/pdf')}
        grobid_url = f"http://{GROBID_HOST}:{GROBID_PORT}/api/processFulltextDocument"
        
        try:
            g_resp = httpx.post(grobid_url, files=files, timeout=60.0)
            g_resp.raise_for_status()
            tei_xml = g_resp.text
            
            # 3. Parse TEI XML
            soup = BeautifulSoup(tei_xml, 'xml')
            
            # Abstract
            abstract_div = soup.find('div', type='abstract')
            abstract_text = abstract_div.get_text(separator=' ', strip=True) if abstract_div else ""
            
            if abstract_text and not paper.abstract_text:
                paper.abstract_text = abstract_text
        except Exception as e:
            print(f"GROBID failed, using fallback metrics: {e}")
            tei_xml = None
            abstract_text = paper.abstract_text # Use what OpenAlex gave us
            soup = None

        # 4. Save Sections
        db.query(PaperSection).filter(PaperSection.paper_id == paper.id).delete()
        
        if abstract_text:
            order = 1
            db.add(PaperSection(
                paper_id=paper.id,
                section_type=SectionType.ABSTRACT,
                content=abstract_text,
                order_index=0
            ))
        else:
            order = 0
            
        # Basic Body/Conclusion heuristic
        # Iterate over all divs in <body>
        body = soup.find('body') if soup else None
        if body:
            order = 1
            for div in body.find_all('div', recursive=False):
                head = div.find('head')
                header_text = head.get_text(strip=True).lower() if head else ""
                
                # Simple classification
                sec_type = SectionType.BODY
                if "conclusion" in header_text or "discussion" in header_text:
                    sec_type = SectionType.CONCLUSION
                
                # Get text content (excluding head)
                # Removing head from text extraction
                if head:
                    head.decompose()
                
                text = div.get_text(separator=' ', strip=True)
                if len(text) > 50: # Ignore tiny sections
                    db.add(PaperSection(
                        paper_id=paper.id,
                        section_type=sec_type,
                        content=text,
                        order_index=order
                    ))
                    order += 1

        paper.availability_status = AvailabilityStatus.OPEN
        db.commit() # Commit text sections first

        # 5. Generate Audio (Async loop inside sync task)
        # We process Abstract and Conclusion primarily for MVP Fast Read
        import asyncio
        from apps.worker.services.tts import TTSService

        async def generate_audio_for_sections():
            sections = db.query(PaperSection).filter(PaperSection.paper_id == paper.id).all()
            print(f"DEBUG: Found {len(sections)} sections to process for audio")
            for section in sections:
                if section.content and len(section.content) > 10:
                    print(f"DEBUG: Generating audio for section {section.order_index} ({section.section_type})")
                    try:
                        filename = await TTSService.generate_audio(section.content[:4000])
                        section.audio_url = f"/audio/{filename}"
                        print(f"DEBUG: Audio generated: {filename}")
                    except Exception as tts_err:
                        print(f"DEBUG: Audio generation failed for section: {tts_err}")
            
            db.commit()

        # Run the async generator
        asyncio.run(generate_audio_for_sections())

        print(f"DEBUG: Ingestion COMPLETE for {paper_id_str}")
        return {"status": "success", "sections_extracted": order}

    except Exception as e:
        db.rollback()
        print(f"Error in ingest_paper: {e}")
        return {"status": "failed", "error": str(e)}
    finally:
        db.close()
