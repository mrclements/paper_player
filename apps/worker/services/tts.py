import edge_tts
import os
import uuid
import asyncio

class TTSService:
    """
    Handles Text-to-Speech generation.
    """
    
    # Save to Next.js public folder so it's served immediately
    # Assuming running from root: apps/web/public/audio
    AUDIO_DIR = os.path.join(os.getcwd(), "apps", "web", "public", "audio")

    @staticmethod
    async def generate_audio(text: str, voice: str = "en-US-ChristopherNeural") -> str:
        """
        Generates audio using Edge TTS. Returns filename.
        """
        if not os.path.exists(TTSService.AUDIO_DIR):
            os.makedirs(TTSService.AUDIO_DIR, exist_ok=True)
            
        filename = f"{uuid.uuid4()}.mp3"
        output_path = os.path.join(TTSService.AUDIO_DIR, filename)
        
        communicate = edge_tts.Communicate(text, voice)
        await communicate.save(output_path)
        
        return filename

    # Hook for ElevenLabs future expansion
    # def generate_elevenlabs(...)
