import httpx
import os
import io
from pypdf import PdfReader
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
            print(f"DEBUG: Downloaded {len(pdf_content)} bytes. Content-Type: {response.headers.get('Content-Type')}")
            print(f"DEBUG: First 50 bytes: {pdf_content[:50]}")
        except Exception as e:
            return {"status": "failed", "error": f"Download failed: {str(e)}"}

        # 2. Process with GROBID
        grobid_success = False
        soup = None
        
        try:
            files = {'input': ('paper.pdf', pdf_content, 'application/pdf')}
            grobid_url = f"http://{GROBID_HOST}:{GROBID_PORT}/api/processFulltextDocument"
            
            g_resp = httpx.post(grobid_url, files=files, timeout=60.0)
            g_resp.raise_for_status()
            tei_xml = g_resp.text
            soup = BeautifulSoup(tei_xml, 'xml')
            grobid_success = True
            
            # Extract Abstract from TEI
            abstract_div = soup.find('div', type='abstract')
            abstract_text = abstract_div.get_text(separator=' ', strip=True) if abstract_div else ""
            if abstract_text and not paper.abstract_text:
                paper.abstract_text = abstract_text
                
        except Exception as e:
            print(f"GROBID failed, falling back to basic PDF extraction: {e}")
            grobid_success = False

        # 4. Save Sections
        db.query(PaperSection).filter(PaperSection.paper_id == paper.id).delete()
        order = 0
        
        # Add Abstract Section if available
        if paper.abstract_text:
            db.add(PaperSection(
                paper_id=paper.id,
                section_type=SectionType.ABSTRACT,
                content=paper.abstract_text,
                order_index=order
            ))
            order += 1

        if grobid_success and soup:
            # Parse TEI XML for structured body
            body = soup.find('body')
            if body:
                for div in body.find_all('div', recursive=False):
                    head = div.find('head')
                    header_text = head.get_text(strip=True).lower() if head else ""
                    
                    sec_type = SectionType.BODY
                    if "conclusion" in header_text or "discussion" in header_text:
                        sec_type = SectionType.CONCLUSION
                    
                    if head:
                        head.decompose()
                    
                    text = div.get_text(separator=' ', strip=True)
                    if len(text) > 50:
                        db.add(PaperSection(
                            paper_id=paper.id,
                            section_type=sec_type,
                            content=text,
                            order_index=order
                        ))
                        order += 1
        else:
            # Fallback: Extract text using PyPDF2
            try:
                print("Using pypdf fallback extraction...")
                pdf_file = io.BytesIO(pdf_content)
                reader = PdfReader(pdf_file)
                full_text = ""
                # Sanitize text: remove null bytes and other problematic characters
                full_text = full_text.replace('\x00', '')
                
                # Filter for speech-friendly characters: printable + common whitespace
                # We specifically want to keep basic punctuation but remove control chars
                full_text = ''.join(char for char in full_text if char.isprintable() or char in '\n\r\t')
                
                # Refined chunking for edge-tts (recommended < 2500 chars for stability)
                MAX_CHUNK = 2500
                chunks = []
                # Simple split by length for now, ideally split on sentences/paragraphs
                for i in range(0, len(full_text), MAX_CHUNK):
                    chunk = full_text[i:i+MAX_CHUNK].strip()
                    if len(chunk) > 20: # Skip tiny fragments
                        chunks.append(chunk)

                for i, chunk in enumerate(chunks):
                    # Quality check: skip if chunk is mostly punctuation/non-alphanumeric (garbage extraction)
                    alnum_count = sum(1 for c in chunk if c.isalnum())
                    if alnum_count / len(chunk) < 0.2:
                        continue

                    db.add(PaperSection(
                        paper_id=paper.id,
                        section_type=SectionType.BODY,
                        content=chunk,
                        order_index=order
                    ))
                    order += 1
                        
                print(f"Fallback extraction created {order} sections (including abstract)")
                
            except Exception as pdf_err:
                print(f"Fallback PDF extraction failed: {pdf_err}")
                return {"status": "failed", "error": f"All extraction methods failed: {pdf_err}"}

        paper.availability_status = AvailabilityStatus.OPEN
        db.commit()

        # 5. Generate Audio
        import asyncio
        from apps.worker.services.tts import TTSService

        async def generate_audio_for_sections():
            sections = db.query(PaperSection).filter(PaperSection.paper_id == paper.id).all()
            print(f"DEBUG: Found {len(sections)} sections to process for audio")
            
            if not sections:
                print("WARNING: No sections found to generate audio for!")
                return

            for section in sections:
                if section.content and len(section.content.strip()) > 10:
                    print(f"DEBUG: Generating audio for section {section.order_index} ({section.section_type})")
                    try:
                        # edge-tts is sensitive to math symbols and complex brackets
                        # Basic cleanup for TTS flow
                        speech_text = section.content.replace('(', ' ').replace(')', ' ').replace('[', ' ').replace(']', ' ')
                        
                        filename = await TTSService.generate_audio(speech_text)
                        section.audio_url = f"/audio/{filename}"
                        db.commit()
                        print(f"DEBUG: Audio generated and committed: {filename}")
                    except Exception as tts_err:
                        print(f"DEBUG: Audio generation failed for section {section.order_index}: {tts_err}")
                        # Don't fail the whole task if one section fails
            
        asyncio.run(generate_audio_for_sections())

        print(f"DEBUG: Ingestion COMPLETE for {paper_id_str}")
        return {"status": "success", "sections_extracted": order}

    except Exception as e:
        db.rollback()
        print(f"Error in ingest_paper: {e}")
        return {"status": "failed", "error": str(e)}
    finally:
        db.close()
