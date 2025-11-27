import re
import unicodedata

def cleanScrapedText(text):
    if not text:
        return ""

    # --- STAGE 1: The Dead Page Detector ---
    # If the page is just an error message or a bot check, discard it entirely.
    lower_text_start = text.lower()[:600] # Only check the first 600 chars for errors
    
    dead_page_triggers = [
        "404 error", "page not found", "sorry, we can't find", "page you are looking for",
        "access denied", "service unavailable", "verifying you are human", 
        "checking your browser", "security check", "cloudflare", "captcha",
        "403 forbidden", "internal server error", "site under maintenance"
    ]
    
    if any(trigger in lower_text_start for trigger in dead_page_triggers):
        return None # Returning None signals the agent that this link failed

    # --- STAGE 2: Normalization ---
    text = unicodedata.normalize("NFKD", text)
    
    # --- STAGE 3: The Cookie Cutter (Header Cleanup) ---
    # Removes common cookie consent paragraphs that appear at the very start
    cookie_patterns = [
        r"we use cookies.*?(accept|deny|manage)",
        r"this website uses cookies.*?(agree|settings)",
        r"by clicking.*?(accept|continue)",
        r"verify(ing)? you are human"
    ]
    
    for pattern in cookie_patterns:
        # Regex looks for these patterns in the first 500 characters (case insensitive)
        match = re.search(pattern, text[:500], re.IGNORECASE | re.DOTALL)
        if match:
            # If found, slice the text to start AFTER the cookie banner
            text = text[match.end():]

    # --- STAGE 4: Line-by-Line Filtering (The "Context-Aware" Logic) ---
    lines = text.splitlines()
    cleaned_lines = []
    
    junk_keywords = {
        "sign in", "sign up", "login", "log in", "register", "subscribe", 
        "search", "menu", "home", "skip to", "main content", "navigation",
        "my account", "profile", "settings", "notifications", "cart", "checkout",
        "download", "app", "get the app", "tune in", "watch live",
        "view", "edit", "history", "talk", "contribute", "donate",
        "previous", "next", "back to top", "sitemap",
        "click here", "read more", "load more", "show more", "continue reading",
        "share", "follow us", "follow", "like", "comment", "repost",
        "facebook", "twitter", "instagram", "linkedin", "youtube", "whatsapp", 
        "advertisement", "sponsored", "ad", "cookie", "privacy policy", 
        "terms of use", "legal", "disclaimer", "copyright", "all rights reserved",
        "trending", "most popular", "latest news", "related articles",
        "author", "published on", "updated on", "photo credit", "source:", "ray id"
    }

    brand_names = {
        "google", "yahoo", "bing", "wikipedia", "facebook", "amazon", 
        "microsoft", "nytimes", "reuters", "cnbc", "bbc", "cnn", 
        "india today", "ndtv", "moneycontrol", "livemint", "business standard", 
        "the hindu", "times of india", "forbes", "bloomberg", "techcrunch",
        "economist", "financial times"
    }

    consecutive_short_lines = 0
    
    for line in lines:
        stripped_line = line.strip()
        if not stripped_line:
            continue

        words = stripped_line.split()
        word_count = len(words)
        lower_line = stripped_line.lower()

        # Rule A: Keep long sentences (Content Protection)
        if word_count > 12:
            cleaned_lines.append(stripped_line)
            consecutive_short_lines = 0 
            continue

        # Rule B: Keep sentences with punctuation
        if stripped_line[-1] in ['.', '!', '?', ':']:
            cleaned_lines.append(stripped_line)
            consecutive_short_lines = 0
            continue

        # Rule C: Filter Junk
        has_junk_keyword = any(kw in lower_line for kw in junk_keywords)
        is_brand_name = lower_line in brand_names
        
        if word_count < 10 and (has_junk_keyword or is_brand_name):
            consecutive_short_lines = 0 
            continue

        # Rule D: Vertical Menu Detector
        if word_count <= 4:
            consecutive_short_lines += 1
        else:
            consecutive_short_lines = 0

        if consecutive_short_lines >= 3:
            continue

        cleaned_lines.append(stripped_line)

    result_text = "\n".join(cleaned_lines)
    result_text = re.sub(r'\n{3,}', '\n\n', result_text)
    
    # ---STAGE 5: Final Sanity Check ---
    # If the result is too short (e.g., < 200 chars), it was probably just a menu/error page
    # that slipped through.
    if len(result_text) < 200:
        return None

    return result_text