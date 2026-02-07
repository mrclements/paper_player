
import asyncio
from apps.api.services.openalex import OpenAlexClient

async def test_search():
    client = OpenAlexClient()
    print("Searching for 'Machine Learning'...")
    results = await client.search_works("Machine Learning")
    print(f"Found {len(results)} results")
    for r in results[:3]:
        print(f"- {r['title']} (OA: {r['oa_url'] is not None})")

if __name__ == "__main__":
    asyncio.run(test_search())
