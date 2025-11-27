import requests
import io
from pypdf import PdfReader

def scrape_pdf_content(url: str, cookies=None):
    """
    Universal PDF Scraper.
    1. Tries direct download (fastest).
    2. Supports passing cookies (for sites that need login/session).
    """
    print(f"   📄 Downloading PDF: {url}")
    
    # Standard Headers to look like a real browser
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "application/pdf,application/xhtml+xml,text/html;q=0.9,*/*;q=0.8"
    }

    try:
        # Attempt download
        response = requests.get(url, headers=headers, cookies=cookies, timeout=20)
        
        if response.status_code == 200:
            # Check if the content is actually a PDF
            if "application/pdf" not in response.headers.get("Content-Type", "") and not url.lower().endswith(".pdf"):
                print(f"   ⚠️ URL is not a PDF (Content-Type: {response.headers.get('Content-Type')})")
                return None

            # Read PDF from memory bytes
            f = io.BytesIO(response.content)
            reader = PdfReader(f)
            
            text = ""
            for page in reader.pages:
                extracted = page.extract_text()
                if extracted:
                    text += extracted + "\n"
            
            # Basic validation
            if len(text) < 50:
                print("   ⚠️ PDF downloaded but text is empty (might be a scanned image).")
                return None
                
            print(f"   ✅ Extracted {len(text)} chars from PDF.")
            return text
        
        else:
            print(f"   ❌ PDF Download failed: Status {response.status_code}")
            return None
            
    except Exception as e:
        print(f"   ❌ PDF processing error: {e}")
        return None