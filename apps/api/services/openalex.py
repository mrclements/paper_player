import httpx
from typing import List, Dict, Optional

class OpenAlexClient:
    BASE_URL = "https://api.openalex.org/works"

    def __init__(self, email: str = "your-email@example.com"):
        self.email = email
    
    async def search_works(self, query: str, limit: int = 20) -> List[Dict]:
        """
        Search OpenAlex for works matching the query.
        Returns a simplified dictionary for each work.
        """
        params = {
            "search": query,
            "filter": "has_fulltext:true",
            "per-page": limit,
            "mailto": self.email
        }
        
        async with httpx.AsyncClient() as client:
            response = await client.get(self.BASE_URL, params=params)
            response.raise_for_status()
            data = response.json()
            
        return [self._parse_work(work) for work in data.get("results", [])]

    def _parse_work(self, work: Dict) -> Dict:
        """
        Parse raw OpenAlex work into our domain usage.
        """
        # Get primary location for OA URL
        oa_url = None
        if work.get("open_access", {}).get("is_oa"):
             oa_url = work.get("open_access", {}).get("oa_url")
        
        # Fallback to best_oa_location if oa_url is missing but claimed OA
        if not oa_url:
            loc = work.get("best_oa_location", {})
            if loc:
                oa_url = loc.get("pdf_url") or loc.get("landing_page_url")

        authors = [a.get("author", {}).get("display_name") for a in work.get("authorships", [])]
        
        # Abstract is inverted in OpenAlex (dictionary of word -> positions). 
        # For snippets we might need to reconstruct it, but often Abstract is NOT fully provided 
        # in the API response directly for copyright reasons, or is inverted index. 
        # We rely on the PDF for full abstract usually, but let's check if we can get it.
        # Actually OpenAlex usually provides `abstract_inverted_index`.
        # We will reconstruct it if present.
        abstract_text = self._reconstruct_abstract(work.get("abstract_inverted_index"))

        return {
            "external_id": work.get("id"),
            "title": work.get("display_name"),
            "authors": authors,
            "year": work.get("publication_year"),
            "venue": work.get("primary_location", {}).get("source", {}).get("display_name") if work.get("primary_location") and work.get("primary_location", {}).get("source") else None,
            "oa_url": oa_url,
            "abstract_text": abstract_text
        }

    def _reconstruct_abstract(self, inverted_index: Optional[Dict]) -> str:
        if not inverted_index:
            return ""
        
        # Inverted index: { "word": [1, 5, 10], "the": [0, 4, 9] }
        # We need to create a list of length max_index + 1 filled with empty strings
        try:
            word_index = []
            for word, positions in inverted_index.items():
                for pos in positions:
                    word_index.append((pos, word))
            
            word_index.sort()
            return " ".join([w[1] for w in word_index])
        except Exception:
            return ""
