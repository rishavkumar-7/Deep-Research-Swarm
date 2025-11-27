# browser_ops.py
import logging
from selenium.webdriver.remote.webdriver import WebDriver

logger = logging.getLogger(__name__)

def safe_get_page_text(driver: WebDriver):
    """
    Extracts visible text directly from the DOM using JavaScript.
    
    Advantages over Ctrl+A/Ctrl+C:
    1. Does not require the browser to be in focus.
    2. Does not interfere with the user's clipboard.
    3. Works in headless mode.
    4. immune to accidental user clicks elsewhere.
    """
    try:
        # 'innerText' gets the visible text, similar to what a user sees 
        # This is functionally equivalent to Select All -> Copy, but handled internally by Chrome.
        content = driver.execute_script("return document.body.innerText;")
        return content
    except Exception as e:
        logger.error(f"Javascript extraction failed: {e}")
        return None

def ensure_browser_focus(driver: WebDriver):
    """
    Optional: Tries to force the browser to the front.
    Note: Modern OSs (Windows 11/MacOS) often block apps from stealing focus 
    to prevent malware behavior, so this is not 100% reliable.
    """
    try:
        driver.switch_to.window(driver.current_window_handle)
        driver.execute_script("window.focus();")
    except Exception:
        pass