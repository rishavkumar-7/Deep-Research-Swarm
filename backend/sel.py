import time
import random
from selenium import webdriver 
from selenium.webdriver.chrome.service import Service 
from selenium.webdriver.common.by import By 
from selenium.webdriver.common.keys import Keys 
from webdriver_manager.chrome import ChromeDriverManager 

import os
import logging
import pyperclip
import json
import functools
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from selenium.common.exceptions import TimeoutException, WebDriverException

import threading
from concurrent.futures import ThreadPoolExecutor, as_completed

from cleanTextData import cleanScrapedText  
from browserOperation import safe_get_page_text  
from pdfHandler import scrape_pdf_content

# --- INTEGRATION: Import Stream Manager ---
from stream_manager import stream_manager

logger = logging.getLogger(__name__)

class PersistentBrowserSession:
    def __init__(self, headless=False):
        self.headless = headless
        self.driver = None
        self.driver_lock = threading.Lock()
        
        # Notify UI: Browser Initializing
        stream_manager.emit("log", "Initializing Browser Session...")
        self._init_driver()
        # Notify UI: Browser Ready
        stream_manager.emit("browser_ready", True)

    def _init_driver(self):
        """Internal method to launch/re-launch the browser"""
        try:
            if self.driver:
                try: self.driver.quit()
                except: pass
            
            options = webdriver.ChromeOptions()
            options.page_load_strategy = 'eager'
            
            # Use headless in production if needed, but for now False is fine
            if self.headless:
                options.add_argument("--headless=new")

            options.add_argument("--no-sandbox")
            options.add_argument("--disable-dev-shm-usage")
            options.add_argument("--disable-gpu")
            options.add_argument("--log-level=3")
            options.add_argument("--disable-blink-features=AutomationControlled")
            options.add_experimental_option("excludeSwitches", ["enable-automation"])
            options.add_experimental_option('useAutomationExtension', False)
            options.add_argument("user-agent=Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36")
            
            prefs = {
                "profile.managed_default_content_settings.images": 2,
                "profile.default_content_setting_values.notifications": 2,
                "profile.managed_default_content_settings.popups": 2,
            }
            options.add_experimental_option("prefs", prefs)

            self.driver = webdriver.Chrome(
                service=Service(ChromeDriverManager().install()), 
                options=options
            )
            self.driver.set_page_load_timeout(20)
            print("   [Browser] Session Started (Refreshed).")
            
        except Exception as e:
            stream_manager.emit("error", f"Browser Init Failed: {str(e)}")
            logger.error(f"Failed to initialize browser: {e}")
            raise e

    def getLinksFromGoogleDotCom(self, searchQuery):
        googleUrl = "https://www.google.com/"
        self.driver.get(googleUrl)
        
        try:
            searchBox = self.driver.find_element(By.NAME, 'q')
        except Exception:
            WebDriverWait(self.driver, 10).until(EC.presence_of_element_located((By.NAME, "q")))
            searchBox = self.driver.find_element(By.NAME, 'q')

        # Fast typing for speed
        for c in searchQuery:
            time.sleep(random.randint(1,2) * 0.1)
            searchBox.send_keys(c)  
        searchBox.send_keys(Keys.ENTER)  
        time.sleep(2)
        
        # Check for CAPTCHA (Simplified for integration)
        if 'sorry' in self.driver.current_url:
            stream_manager.emit("log", "⚠️ CAPTCHA detected. Please solve manually.")
            time.sleep(10)
        
        try:
            WebDriverWait(self.driver, 5).until(EC.presence_of_element_located((By.ID, "search")))
        except:
            pass

        ah3Elements = self.driver.find_elements(By.XPATH, "//a[h3]")
        
        scrappedLinks = []
        # Limit links to top 5 to keep UI clean
        for link in ah3Elements:
            url = link.get_attribute("href")
            scrappedLinks.append(url)
            
            # --- INTEGRATION: Notify UI of Found Link ---
            # This triggers the "pop up" animation in the frontend
            stream_manager.emit("url_found", url)

        return scrappedLinks

    def runSeleniumBrowser(self, queries, depth=1):
        depth = depth
        copiedDoc = []
        if isinstance(queries, str): queries = [queries]

        scrappedContentDir='scrappedContentDir'

        try:
  
            for query in queries:
                # Notify UI: Searching
                stream_manager.emit("agent_status", {"agent": "Web Scraper", "status": "working", "log": f"Googling : {query}"})
     
                linksFromGoogleDotCom = self.getLinksFromGoogleDotCom(query)
                contents = {f"{query}": {}}
                
                with ThreadPoolExecutor(max_workers=5) as executor:
                    future_to_link = {
                        executor.submit(self.process_single_link, link): link 
                        for link in linksFromGoogleDotCom
                    }
                    
                    for future in as_completed(future_to_link):
                        data = future.result()
                        if data:
                            contents[query].update(data)

                copiedDoc.append(contents)
                
                # Save locally (Legacy support)
                contentFileName = f"{query.replace(' ', '_')}.txt"
                scrappedContentPath = os.path.join(scrappedContentDir, contentFileName)
                if not os.path.exists(scrappedContentDir): os.makedirs(scrappedContentDir, exist_ok=True)
                with open(scrappedContentPath, 'w', encoding='utf-8') as f:
                    json.dump(contents[query], f, indent=4)

        except Exception as e:
            logger.error(f"Failed during browser run: {e}")
        
        return copiedDoc

    def close_session(self):
        if self.driver:
            self.driver.quit()

    def process_single_link(self, link):
            # --- LOGIC 1: ArXiv Fix ---
            if "arxiv.org/abs/" in link:
                link = link.replace("arxiv.org/abs/", "arxiv.org/pdf/")
                if not link.endswith(".pdf"): link += ".pdf"

            # --- INTEGRATION: Notify UI Reading Started ---
            stream_manager.emit("log", f"Reading: {link}")

            # --- LOGIC 2: PDF Handling ---
            if ".pdf" in link.lower() or "arxiv.org/pdf" in link:
                pdf_text = scrape_pdf_content(link)
                if pdf_text and len(pdf_text) > 100:
                    return {link: pdf_text}
                return None

            # --- LOGIC 3: Selenium ---
            with self.driver_lock:
                try:
                    self.driver.get(link)
                    
                    # Basic Wait
                    try:
                        WebDriverWait(self.driver, 3).until(
                            lambda d: len(d.find_element(By.TAG_NAME, "body").text.strip()) > 200
                        )
                    except: pass 

                    raw_content = safe_get_page_text(self.driver)
                    
                    bad_keywords = ["Access denied", "Security Check", "Are you a robot", "403 Forbidden"]
                    if any(k in raw_content for k in bad_keywords):
                        return None

                    if raw_content:
                        finalText = cleanScrapedText(raw_content)
                        if finalText:
                            # --- INTEGRATION: Notify UI Content Scraped ---
                            # stream_manager.emit("content_scraped", {"link": link, "length": len(finalText)})
                            return {link: finalText}
                except Exception as e:
                    pass
            
            return None    

if __name__ == "__main__":
    # Test block
    agent = PersistentBrowserSession()
    agent.runSeleniumBrowser(["test query"])