import queue
import json
import time

class StreamManager:
    """
    A singleton class to manage event streaming from deep inside the backend 
    to the frontend API.
    """
    _instance = None
    
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(StreamManager, cls).__new__(cls)
            cls._instance.event_queue = queue.Queue()
        return cls._instance

    def emit(self, event_type, data):
        """
        Pushes an event to the queue.
        event_type: 'url', 'log', 'agent_status', 'token_usage'
        data: The payload (string or dict)
        """
        payload = {
            "timestamp": time.time(),
            "type": event_type,
            "data": data
        }
        self.event_queue.put(json.dumps(payload))
        # Also print to console for debugging
        # print(f"[STREAM] {event_type}: {str(data)[:50]}...")

    def get_events(self):
        """Generator that yields events for the FastAPI SSE response"""
        while True:
            try:
                # Wait for an event (blocking with timeout to allow keep-alive)
                message = self.event_queue.get(timeout=1.0)
                yield f"data: {message}\n\n"
            except queue.Empty:
                # Send a keep-alive comment to prevent browser timeout
                yield ": keep-alive\n\n"

# Global instance
stream_manager = StreamManager()