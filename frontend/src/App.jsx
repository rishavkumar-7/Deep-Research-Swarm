import React, { useState, useEffect, useRef } from 'react';
import { 
  Send, Paperclip, Mic, Settings, ChevronLeft, ChevronRight, 
  Globe, Database, ShieldCheck, FileText, Play, 
  Pause, CheckCircle, AlertTriangle, Download, Share2, 
  Layout, Zap, Server, Layers, Search, X, FileOutput,
  Menu, Cpu, Activity, ArrowRight, RefreshCw, File, Sun, Moon,
  Maximize2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
// --- Types & Mock Data ---

const MODELS = [
  { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro', icon: '⚡', description: 'Best for complex reasoning' },
  { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash', icon: '🚀', description: 'Fast and efficient' },
  { id: 'gemini-lite', name: 'Gemini Lite', icon: '🍃', description: 'Lightweight tasks' },
];

const AGENTS = [
  { id: 1, name: 'Coordinator', role: 'Planner', color: 'bg-purple-500' },
  { id: 2, name: 'Web Scraper', role: 'Retrieval', color: 'bg-blue-500' },
  { id: 3, name: 'Deep Analyst', role: 'Analysis', color: 'bg-indigo-500' },
  { id: 4, name: 'Fact Checker', role: 'Verification', color: 'bg-green-500' },
  { id: 5, name: 'Formatter', role: 'Reporting', color: 'bg-orange-500' },
];

// --- Components ---

// 1. Thinking / Source Stream Widget (Perplexity Style)
const ThinkingWidget = ({ steps, urls, plan, activePlanItem, isExpanded, toggleExpand, isThinking }) => {
  const logsEndRef = useRef(null);
  const [showAllUrls, setShowAllUrls] = useState(false);

  // Auto-scroll to bottom whenever new steps are added
  useEffect(() => {
    if (isExpanded && logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [steps, isExpanded]);

  // Calculate which URLs to show
  const visibleUrls = showAllUrls ? urls : urls.slice(0, 8);
  const hiddenCount = urls.length - 8;

  return (
    <div className="mb-4 rounded-xl border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900/50 overflow-hidden shadow-sm">
      {/* Header */}
      <div 
        onClick={toggleExpand}
        className="flex items-center justify-between p-3 cursor-pointer hover:bg-zinc-100 dark:hover:bg-zinc-800/50 transition-colors"
      >
        <div className="flex items-center gap-3">
          {isThinking ? (
            <div className="relative flex h-4 w-4">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-4 w-4 bg-blue-500"></span>
            </div>
          ) : (
            <CheckCircle className="h-5 w-5 text-emerald-500" />
          )}
          <span className="text-sm font-semibold text-zinc-700 dark:text-zinc-200">
            {isThinking ? 'Researching & Reasoning...' : 'Research Complete'}
          </span>
        </div>
        <div className="flex items-center gap-3 text-xs text-zinc-500">
          <span className="flex items-center gap-1 bg-white dark:bg-zinc-800 px-2 py-1 rounded border border-zinc-200 dark:border-zinc-700">
            <Globe className="h-3 w-3" /> {urls.length} Sources
          </span>
          <ChevronRight className={`h-4 w-4 transition-transform ${isExpanded ? 'rotate-90' : ''}`} />
        </div>
      </div>

      <AnimatePresence>
        {isExpanded && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-t border-zinc-200 dark:border-zinc-800"
          >
            <div className="p-4 space-y-4">
              
              {/* --- SECTION 1: THE PLAN (New) --- */}
              {plan && plan.length > 0 && (
                <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-3 mb-4">
                   <div className="flex items-center gap-2 mb-2 pb-2 border-b border-zinc-100 dark:border-zinc-800">
                      <Layers className="h-3 w-3 text-zinc-500" /> 
                      <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">Research Plan</span>
                   </div>
                   <div className="space-y-1.5 max-h-48 overflow-y-auto custom-scrollbar pr-1">
                      {plan.map((item, idx) => {
                        // Determine State
                        const isSubItem = item.trim().startsWith('-');
                        const cleanItem = item.replace(/^[ -]+/, ''); // Remove leading dashes/spaces
                        
                        // Logic: If activePlanItem matches this line, it's active.
                        // If the index is less than the active one found in the full list, it's done.
                        // (Simple approximation: we compare the text directly or index if passed)
                        
                        let status = 'pending';
                        if (activePlanItem === cleanItem || activePlanItem === item) status = 'active';
                        // If we have passed this item in the list (this is a bit tricky without exact index tracking from backend, 
                        // but we can assume if we are working on item X, everything before X in the array is done)
                        const activeIndex = plan.findIndex(p => p.includes(activePlanItem) || p === activePlanItem);
                        if (activeIndex > -1 && idx < activeIndex) status = 'done';
                        
                        return (
                          <div key={idx} className={`flex items-start gap-2 text-xs ${isSubItem ? 'pl-4' : ''}`}>
                             {/* Status Dot */}
                             <div className="mt-1 flex-shrink-0">
                                {status === 'done' && <CheckCircle className="h-3 w-3 text-emerald-500" />}
                                {status === 'active' && (
                                  <div className="relative flex h-2.5 w-2.5">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-blue-500"></span>
                                  </div>
                                )}
                                {status === 'pending' && <div className="h-2.5 w-2.5 rounded-full border border-zinc-300 dark:border-zinc-700 bg-transparent" />}
                             </div>
                             
                             {/* Text */}
                             <span className={`${status === 'active' ? 'text-blue-600 dark:text-blue-400 font-semibold' : status === 'done' ? 'text-zinc-500 line-through opacity-80' : 'text-zinc-600 dark:text-zinc-400'}`}>
                               {cleanItem}
                             </span>
                          </div>
                        )
                      })}
                   </div>
                </div>
              )}

              {/* --- SECTION 2: SOURCES --- */}
              {urls.length > 0 && (
                <div className="mb-4">
                  <div className="flex flex-wrap gap-2">
                    {visibleUrls.map((url, idx) => (
                      <motion.a 
                        key={idx}
                        href={`https://${url}`}
                        target="_blank"
                        initial={{ scale: 0.8, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="flex items-center gap-2 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 px-3 py-1.5 rounded-full shadow-sm text-xs hover:border-blue-400 transition-colors cursor-pointer group"
                      >
                        <div className="w-4 h-4 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-[8px] uppercase font-bold text-zinc-500">
                           {url.charAt(0)}
                        </div>
                        <span className="truncate max-w-[150px] text-zinc-600 dark:text-zinc-400 group-hover:text-blue-600">{url}</span>
                      </motion.a>
                    ))}
                  </div>
                  {urls.length > 8 && (
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowAllUrls(!showAllUrls);
                      }}
                      className="mt-3 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
                    >
                      {showAllUrls ? (
                        <>Show Less <ChevronLeft className="h-3 w-3 rotate-90" /></>
                      ) : (
                        <>Show {hiddenCount} more sources <ChevronRight className="h-3 w-3 rotate-90" /></>
                      )}
                    </button>
                  )}
                </div>
              )}
              
              {/* --- SECTION 3: LOGS --- */}
              <div className="space-y-3 pl-2 border-l-2 border-zinc-200 dark:border-zinc-800 ml-1 max-h-60 overflow-y-auto custom-scrollbar pr-2">
                {steps.map((step, i) => (
                  <motion.div 
                    key={i}
                    initial={{ x: -10, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    className="flex items-start gap-3"
                  >
                     <div className={`mt-0.5 w-2 h-2 rounded-full flex-shrink-0 ${step.status === 'done' ? 'bg-emerald-400' : 'bg-blue-400 animate-pulse'}`} />
                     <div className="text-xs text-zinc-600 dark:text-zinc-400 font-mono leading-relaxed">
                        <span className="font-semibold text-zinc-800 dark:text-zinc-200">{step.agent}:</span> {step.text}
                     </div>
                  </motion.div>
                ))}
                <div ref={logsEndRef} />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
// 2. Main App
export default function DeepResearchApp() {
  // --- State ---
  const [apiKey, setApiKey] = useState('');
  const [showApiModal, setShowApiModal] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [toolsOpen, setToolsOpen] = useState(true);
  const [darkMode, setDarkMode] = useState(() => {
  // Check if user has a saved preference
  const saved = localStorage.getItem('darkMode');
  // Default to dark mode if no preference
  return saved ? JSON.parse(saved) : true;
});
  
  // Chat & Research State
  const [selectedModel, setSelectedModel] = useState(MODELS[0]);
  const [deepResearchMode, setDeepResearchMode] = useState(true);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([
    { 
      role: 'assistant', 
      content: "Hello! I'm ready to conduct deep multi-hop research for you. Toggle 'Deep Research' for complex queries.",
      type: 'intro' 
    }
  ]);
  const messagesEndRef = useRef(null);

  // Simulation State
  const [isBrowserLoading, setIsBrowserLoading] = useState(false);
  const [browserProgress, setBrowserProgress] = useState(0);
  const [currentAgentStates, setCurrentAgentStates] = useState(AGENTS.map(a => ({ ...a, status: 'idle', progress: 0 })));
  const [activeTab, setActiveTab] = useState('monitor');

  // Stats
  const [stats, setStats] = useState({ inputTokens: 0, outputTokens: 0, cost: 0 });

  // --- Effects ---
  // Dark mode effect - ADD THIS HERE
useEffect(() => {
  localStorage.setItem('darkMode', JSON.stringify(darkMode));
  // Force re-render by updating a key or state if needed
  console.log('Dark mode toggled:', darkMode);
}, [darkMode]);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, currentAgentStates, thinkingState => thinkingState]); // Trigger on updates

  // --- Handlers ---

  // --- Handlers ---

  const handleSend = async () => {
    if (!input.trim()) return;

    // 1. Add User Message to UI
    const userMsg = { role: 'user', content: input };
    setMessages(prev => [...prev, userMsg]);
    const currentInput = input; 
    setInput(''); // Clear input box
    setStats(prev => ({ ...prev, inputTokens: prev.inputTokens + currentInput.length / 4 }));

    // 2. Check Mode
    if (deepResearchMode) {
      // Trigger Real Deep Research (SSE)
      startRealDeepResearch(currentInput);
    } else {
      // Trigger Simple Chat (REST API)
      try {
        // Add a temporary loading placeholder
        setMessages(prev => [...prev, { role: 'assistant', content: "Thinking...", type: 'simple', temp: true }]);
        
        const response = await fetch('http://localhost:8000/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            message: currentInput, 
            model_id: selectedModel.id,
            history: messages.filter(m => m.role !== 'intro' && !m.temp) // Filter out intro and temp messages
          })
        });

        const data = await response.json();

        // Replace placeholder with real response - format the content properly
        setMessages(prev => prev.map(m => {
          if (m.temp) {
            // Clean up the response - remove extra markdown artifacts
            let cleanContent = data.response
              .replace(/\*\*/g, '') // Remove bold markers
              .trim();
            
            return { 
              role: 'assistant', 
              content: cleanContent, 
              type: 'simple' 
            };
          }
          return m;
        }));
        
        setStats(prev => ({ ...prev, outputTokens: prev.outputTokens + (data.response.length / 4) }));

      } catch (e) {
        console.error("Chat Error:", e);
        setMessages(prev => prev.map(m => {
          if (m.temp) return { role: 'assistant', content: "⚠️ Error: Could not connect to backend. Is port 8000 running?", type: 'simple' };
          return m;
        }));
      }
    }
  };

  const startRealDeepResearch = (query) => {
    const thinkMsgId = Date.now();
    
    // 1. Create the "Thinking" Message Bubble
    // UPDATED: Now includes 'plan' and 'activePlanItem'
    setMessages(prev => [...prev, { 
      id: thinkMsgId,
      role: 'assistant', 
      content: "", 
      type: 'thinking',
      steps: [],
      urls: [],
      plan: [],           // <--- NEW: Stores the list of tasks
      activePlanItem: '', // <--- NEW: Tracks what is currently being researched
      isExpanded: true,
      isThinking: true
    }]);

    // 2. UI Visuals (Browser Loading Bar)
    setIsBrowserLoading(true);
    setBrowserProgress(10); 
    
    // 3. Open Connection to Backend
    // Note: Ensure 'apiKey' state is accessible here
    const eventSource = new EventSource(`http://localhost:8000/stream_chat?message=${encodeURIComponent(query)}&model_id=${selectedModel.id}&google_api_key=${encodeURIComponent(apiKey)}`);

    // 4. Listen for Events
    eventSource.onmessage = (event) => {
      const payload = JSON.parse(event.data);
      const { type, data } = payload;

      // --- NEW: CATCH PLAN FROM LOGS ---
      if (type === 'log' && typeof data === 'string' && data.includes("📋 Plan:")) {
          try {
            const rawPlan = data.replace("📋 Plan: ", "").trim();
            // Python sends a string like "['Item A', 'Item B']"
            // We clean it up to get a Javascript Array
            const planItems = rawPlan
                .replace(/^\[|\]$/g, '') // Remove brackets
                .split("', '")           // Split by ', '
                .map(s => s.replace(/'/g, "").replace(/"/g, "").trim()); // Clean quotes
            
            setMessages(prev => prev.map(m => {
              if (m.id === thinkMsgId) {
                return { ...m, plan: planItems };
              }
              return m;
            }));
          } catch (e) {
            console.error("Failed to parse plan:", e);
          }
      }

      // --- NEW: TRACK ACTIVE TOPIC ---
      // The backend sends: "Researching: [Topic Name]" inside the 'Web Scraper' status
      if (type === 'agent_status' && data.agent === 'Web Scraper' && data.log && data.log.includes("Researching:")) {
          const topic = data.log.replace("Researching: ", "").trim();
          setMessages(prev => prev.map(m => {
              if (m.id === thinkMsgId) {
                return { ...m, activePlanItem: topic };
              }
              return m;
          }));
      }

      // --- EXISTING LOGIC ---

      if (type === 'log' || type === 'thinking_step') {
        setMessages(prev => prev.map(m => {
          if (m.id === thinkMsgId) {
            return {
              ...m,
              steps: [...m.steps, { agent: 'System', text: data, status: 'done' }]
            };
          }
          return m;
        }));
      }

      else if (type === 'url_found' || type === 'url') {
        setMessages(prev => prev.map(m => {
          if (m.id === thinkMsgId && !m.urls.includes(data)) {
             return { ...m, urls: [...m.urls, data] };
          }
          return m;
        }));
      }

      else if (type === 'agent_status') {
        setCurrentAgentStates(prev => prev.map(a => {
          if (a.name === data.agent) {
            return { ...a, status: data.status, progress: data.progress };
          }
          return a;
        }));

        if (data.log) {
          setMessages(prev => prev.map(m => {
            if (m.id === thinkMsgId) {
              return {
                ...m,
                steps: [...m.steps, { agent: data.agent, text: data.log, status: 'done' }]
              };
            }
            return m;
          }));
        }
      }

      else if (type === 'research_complete') {
        const { report } = data;
        setMessages(prev => prev.map(m => {
          if (m.id === thinkMsgId) {
            return { 
              ...m, 
              isThinking: false, 
              isExpanded: false, 
              type: 'report', 
              content: report 
            };
          }
          return m;
        }));
        setDeepResearchMode(false);
        setIsBrowserLoading(false);
        setBrowserProgress(100);
        eventSource.close();
      }
      
      else if (type === 'error') {
        console.error("Backend Error:", data);
        eventSource.close();
        setIsBrowserLoading(false);
      }
    };

    eventSource.onerror = (err) => {
        console.error("EventSource failed:", err);
        eventSource.close();
        setIsBrowserLoading(false);
        setMessages(prev => prev.map(m => {
          if (m.id === thinkMsgId && m.isThinking) {
             return { 
               ...m, 
               isThinking: false, 
               content: `**Connection Lost.** \n\nPlease check if the backend server is running on port 8000.\n\nLast Log: ${m.steps.length > 0 ? m.steps[m.steps.length-1].text : 'None'}` 
             };
          }
          return m;
        }));
    };
  };

  // Note: The 'simulateAgentWorkflow' function is deleted as it is no longer needed.



  // --- Render ---

  return (
  <div className="flex h-screen w-full font-sans overflow-hidden transition-colors duration-200">
    <div className={`${darkMode ? 'dark' : ''} flex h-full w-full bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100`}>

        {/* API Modal */}
        {showApiModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="bg-white dark:bg-zinc-900 p-8 rounded-2xl shadow-2xl w-[400px] border border-zinc-200 dark:border-zinc-800"
            >
              <div className="flex flex-col items-center mb-6">
                <div className="w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center mb-4 shadow-lg shadow-blue-500/30">
                  <Zap className="h-6 w-6 text-white" />
                </div>
                <h2 className="text-2xl font-bold">Welcome</h2>
                <p className="text-zinc-500 text-center mt-2">Enter your Gemini API Key to initialize the multi-agent swarm.</p>
              </div>
              <input 
                type="password" 
                className="w-full p-3 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl mb-4 focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                placeholder="sk-..."
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
              />
              <button 
                disabled={!apiKey}
                onClick={() => setShowApiModal(false)}
                className="w-full bg-blue-600 text-white py-3 rounded-xl font-medium hover:bg-blue-700 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
              >
                Start Researching <ArrowRight className="h-4 w-4" />
              </button>
            </motion.div>
          </div>
        )}

        {/* 1. Left Sidebar */}
        <AnimatePresence>
          {sidebarOpen && (
            <motion.div 
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 280, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              className="flex flex-col border-r border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50 h-full flex-shrink-0"
            >
              <div className="p-4 space-y-2">
                <button className="w-full flex items-center gap-2 px-4 py-3 bg-white dark:bg-zinc-800 rounded-xl shadow-sm border border-zinc-200 dark:border-zinc-700 text-sm font-medium hover:border-blue-500 transition-colors group">
                  <div className="p-1 bg-zinc-100 dark:bg-zinc-700 rounded-md group-hover:bg-blue-100 dark:group-hover:bg-blue-900/30 transition-colors">
                    <Layout className="h-4 w-4 text-zinc-600 dark:text-zinc-300 group-hover:text-blue-600" />
                  </div>
                  <span>New Research</span>
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-3 space-y-6 mt-4">
                <div>
                  <div className="text-xs font-semibold text-zinc-400 px-3 mb-2 uppercase tracking-wider">Today</div>
                  <div className="space-y-1">
                     {['Quantum Computing 2025', 'Nvidia Stock Analysis'].map(t => (
                       <div key={t} className="px-3 py-2 rounded-lg hover:bg-zinc-200 dark:hover:bg-zinc-800 cursor-pointer text-sm text-zinc-600 dark:text-zinc-300 truncate transition-colors">
                         {t}
                       </div>
                     ))}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-semibold text-zinc-400 px-3 mb-2 uppercase tracking-wider">Previous 7 Days</div>
                  <div className="space-y-1">
                     {['React 19 Features', 'Carbon Capture Tech', 'SpaceX Starship Timeline'].map(t => (
                       <div key={t} className="px-3 py-2 rounded-lg hover:bg-zinc-200 dark:hover:bg-zinc-800 cursor-pointer text-sm text-zinc-600 dark:text-zinc-300 truncate transition-colors">
                         {t}
                       </div>
                     ))}
                  </div>
                </div>
              </div>

              {/* Sidebar Footer */}
              <div className="p-4 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
                {/* Dark Mode Toggle */}
                <button 
                  onClick={() => setDarkMode(!darkMode)}
                  className="flex items-center gap-3 w-full p-2 hover:bg-zinc-200 dark:hover:bg-zinc-800 rounded-xl cursor-pointer transition-colors text-sm text-zinc-600 dark:text-zinc-400"
                >
                  {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                  <span>{darkMode ? 'Light Mode' : 'Dark Mode'}</span>
                </button>

                {/* User Profile */}
                <div className="flex items-center gap-3 p-2 hover:bg-zinc-200 dark:hover:bg-zinc-800 rounded-xl cursor-pointer transition-colors">
                  <div className="h-9 w-9 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex items-center justify-center text-white text-xs font-bold shadow-md">
                    DR
                  </div>
                  <div className="flex-1 overflow-hidden">
                    <div className="text-sm font-medium truncate">DeepResearcher</div>
                    <div className="text-xs text-zinc-500 truncate">Pro Plan Active</div>
                  </div>
                  <Settings className="h-4 w-4 text-zinc-400" />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 2. Center Chat Area */}
        <div className="flex-1 flex flex-col relative min-w-0 bg-white dark:bg-zinc-950 transition-colors duration-200">
          
          {/* Header */}
          <div className="h-16 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between px-6 bg-white/80 dark:bg-zinc-950/80 backdrop-blur-md z-10 sticky top-0">
            <div className="flex items-center gap-3">
              <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg text-zinc-500 transition-colors">
                <Menu className="h-5 w-5" />
              </button>
              
              {/* Model Selector */}
              <div className="relative group">
                <button className="flex items-center gap-2 text-sm font-medium px-3 py-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-colors border border-transparent hover:border-zinc-200 dark:hover:border-zinc-700">
                  <span>{selectedModel.icon}</span>
                  {selectedModel.name}
                  <ChevronRight className="h-3 w-3 rotate-90 text-zinc-400" />
                </button>
                {/* Dropdown Placeholder */}
                <div className="absolute top-full left-0 mt-2 w-64 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-xl p-1 hidden group-focus-within:block group-hover:block z-50">
                  {MODELS.map(m => (
                    <div key={m.id} onClick={() => setSelectedModel(m)} className="flex items-center gap-3 p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg cursor-pointer">
                      <span className="text-lg">{m.icon}</span>
                      <div>
                        <div className="text-sm font-medium">{m.name}</div>
                        <div className="text-[10px] text-zinc-500">{m.description}</div>
                      </div>
                      {selectedModel.id === m.id && <CheckCircle className="h-3 w-3 text-blue-500 ml-auto" />}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button onClick={() => setToolsOpen(!toolsOpen)} className={`p-2 rounded-lg transition-colors flex items-center gap-2 text-sm font-medium ${toolsOpen ? 'bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400' : 'hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500'}`}>
                <Activity className="h-5 w-5" />
                <span className="hidden md:inline">Live Agents</span>
              </button>
            </div>
          </div>

          {/* Chat Stream */}
          <div className="flex-1 overflow-y-auto p-4 md:p-8 scroll-smooth custom-scrollbar">
            <div className="max-w-3xl mx-auto space-y-8">
              {messages.map((msg, idx) => (
                <div key={idx} className={`flex gap-4 ${msg.role === 'user' ? 'justify-end' : ''}`}>
                  
                  {/* Avatar (Assistant only) */}
                  {msg.role === 'assistant' && (
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white shadow-lg flex-shrink-0 mt-1">
                      <Zap className="h-4 w-4" />
                    </div>
                  )}
                  
                  <div className={`space-y-2 max-w-[85%] ${msg.role === 'user' ? 'bg-zinc-100 dark:bg-zinc-800 px-5 py-3 rounded-2xl rounded-tr-sm text-zinc-800 dark:text-zinc-100' : 'w-full'}`}>
                    
                    {/* Thinking Widget Injection */}
                    {msg.role === 'assistant' && (msg.type === 'thinking' || msg.steps) && (
                      <ThinkingWidget 
                        steps={msg.steps || []} 
                        urls={msg.urls || []} 
                        isExpanded={msg.isExpanded}
                        isThinking={msg.isThinking}
                        toggleExpand={() => {
                          setMessages(prev => prev.map((m, i) => i === idx ? { ...m, isExpanded: !m.isExpanded } : m));
                        }}
                      />
                    )}

                    {/* Report Box (Gemini Style) */}
                    {msg.type === 'report' ? (
                      <motion.div 
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-sm"
                      >
                        {/* Report Header with Actions */}
                        {/* <div className="bg-blue-50/50 dark:bg-blue-900/10 px-4 py-3 border-b border-zinc-100 dark:border-zinc-800/50 flex justify-between items-center">
                          <div className="flex items-center gap-2 text-blue-700 dark:text-blue-400">
                             <FileText className="h-4 w-4" />
                             <span className="text-xs font-bold uppercase tracking-wide">Comprehensive Research</span>
                          </div>
                          <div className="flex gap-2">
                            <button className="p-1.5 hover:bg-blue-100 dark:hover:bg-blue-800/30 rounded text-blue-600 dark:text-blue-400 transition-colors" title="Download PDF">
                              <Download className="h-4 w-4" />
                            </button>
                            <button className="p-1.5 hover:bg-blue-100 dark:hover:bg-blue-800/30 rounded text-blue-600 dark:text-blue-400 transition-colors" title="Share Report">
                              <Share2 className="h-4 w-4" />
                            </button>
                             <button className="p-1.5 hover:bg-blue-100 dark:hover:bg-blue-800/30 rounded text-blue-600 dark:text-blue-400 transition-colors" title="Expand">
                              <Maximize2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div> */}
                        
                        {/* Scrollable Content Area */}
                        <div className="p-6 max-h-[500px] overflow-y-auto custom-scrollbar bg-zinc-50/30 dark:bg-zinc-900/30">
                           <div className="prose dark:prose-invert prose-sm max-w-none">
                              {msg.content.split('\n').map((line, i) => {
                                 if (line.startsWith('## ')) return <h2 key={i} className="text-xl font-bold mt-4 mb-2 text-zinc-900 dark:text-zinc-100 border-b border-zinc-200 dark:border-zinc-800 pb-2">{line.replace('## ', '')}</h2>;
                                 if (line.startsWith('### ')) return <h3 key={i} className="text-lg font-bold mt-4 mb-2 text-zinc-800 dark:text-zinc-200">{line.replace('### ', '')}</h3>;
                                 if (line.startsWith('1. ')) return <div key={i} className="ml-0 mb-2 pl-4 border-l-2 border-blue-500 bg-blue-50/50 dark:bg-blue-900/10 p-2 rounded-r"><span className="font-bold text-blue-700 dark:text-blue-400">{line.substring(0,2)}</span><span className="text-zinc-700 dark:text-zinc-300">{line.substring(3)}</span></div>;
                                 return <p key={i} className="mb-3 text-zinc-600 dark:text-zinc-400 leading-relaxed">{line.replace(/\*\*(.*?)\*\*/g, (match, p1) => p1)}</p>;
                               })}
                           </div>
                        </div>
                        <div className="px-4 py-2 bg-zinc-50 dark:bg-zinc-900 border-t border-zinc-100 dark:border-zinc-800 text-[10px] text-zinc-400 flex justify-between">
                           <span>Generated by Gemini 2.5 Pro Agent Swarm</span>
                           <span>{new Date().toLocaleDateString()}</span>
                        </div>
                      </motion.div>
                    ) : (
                      /* Standard Chat Message */
                      /* Standard Chat Message */
                        msg.content && (
                          <div className="text-[15px] leading-relaxed max-w-none text-zinc-700 dark:text-zinc-300">
                            {msg.content.split('\n').map((paragraph, i) => {
                              // Handle bullet points
                              if (paragraph.trim().startsWith('* ') || paragraph.trim().startsWith('- ')) {
                                return (
                                  <li key={i} className="ml-6 mb-2 list-disc">
                                    {paragraph.trim().substring(2)}
                                  </li>
                                );
                              }
                              // Handle numbered lists
                              if (/^\d+\./.test(paragraph.trim())) {
                                return (
                                  <li key={i} className="ml-6 mb-2 list-decimal">
                                    {paragraph.trim().replace(/^\d+\.\s*/, '')}
                                  </li>
                                );
                              }
                              // Handle headers
                              if (paragraph.trim().startsWith('###')) {
                                return (
                                  <h3 key={i} className="text-base font-semibold mt-4 mb-2 text-zinc-800 dark:text-zinc-200">
                                    {paragraph.replace(/^###\s*/, '')}
                                  </h3>
                                );
                              }
                              // Regular paragraphs
                              if (paragraph.trim()) {
                                return (
                                  <p key={i} className="mb-3">
                                    {paragraph}
                                  </p>
                                );
                              }
                              return null;
                            })}
                          </div>
                        )
                    )}

                  </div>
                </div>
              ))}
              {/* Spacer to prevent chat from hiding behind the input box */}
              <div className="h-48 w-full flex-shrink-0" />
              <div ref={messagesEndRef} /> {/* Scroll Anchor */}
            </div>
          </div>

          {/* Input Area */}
          <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-white via-white to-transparent dark:from-zinc-950 dark:via-zinc-950 pt-20 pb-6 px-4">
            <div className="max-w-3xl mx-auto relative">
              
              {/* Browser Loading Animation (Stalls at 60%) */}
              <AnimatePresence>
                {isBrowserLoading && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }} 
                    animate={{ opacity: 1, y: 0 }} 
                    exit={{ opacity: 0, y: 10 }}
                    className="absolute -top-12 left-0 right-0 mx-auto w-fit"
                  >
                    <div className="bg-white dark:bg-zinc-900 shadow-xl border border-zinc-200 dark:border-zinc-800 rounded-full px-4 py-2 flex items-center gap-3">
                      <div className="relative w-4 h-4">
                        <RefreshCw className="h-4 w-4 text-blue-600 animate-spin" />
                      </div>
                      <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300">Initializing Secure Browser Environment...</span>
                      <div className="w-24 h-1.5 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                        <motion.div 
                          className="h-full bg-blue-600"
                          animate={{ width: `${browserProgress}%` }}
                          transition={{ type: "spring", bounce: 0 }}
                        />
                      </div>
                      <span className="text-xs font-mono text-zinc-400">{browserProgress}%</span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Main Input Box */}
              <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-xl dark:shadow-zinc-900/50 overflow-hidden ring-1 ring-zinc-900/5 dark:ring-zinc-100/10 focus-within:ring-2 focus-within:ring-blue-500/50 transition-shadow">
                
                {/* Toolbar */}
                <div className="px-3 pt-2 flex items-center justify-between">
                   <div className="flex items-center gap-1">
                      <button className="p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg text-zinc-500 transition-colors tooltip" title="Attach File">
                        <Paperclip className="h-4 w-4" />
                      </button>
                      
                      {/* Deep Research Toggle */}
                      <button
                        onClick={() => setDeepResearchMode(!deepResearchMode)}
                        className={`ml-2 flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all select-none border ${
                          deepResearchMode 
                          ? 'bg-blue-50 text-blue-600 border-blue-200 dark:bg-blue-900/20 dark:text-blue-400 dark:border-blue-800' 
                          : 'bg-zinc-50 text-zinc-500 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700'
                        }`}
                      >
                        <Globe className={`h-3 w-3 ${deepResearchMode ? 'animate-pulse' : ''}`} />
                        Deep Research {deepResearchMode ? 'ON' : 'OFF'}
                      </button>
                   </div>
                   
                   <div className="flex items-center gap-3 text-xs text-zinc-400 pr-2">
                      <span className="flex items-center gap-1"><ShieldCheck className="h-3 w-3"/> Private</span>
                      <span className="flex items-center gap-1"><FileText className="h-3 w-3"/> Global KB</span>
                   </div>
                </div>

                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleSend()}
                  placeholder={deepResearchMode ? "Ask a complex research question (e.g., 'Analyze the impact of...') ..." : "Ask anything..."}
                  className="w-full bg-transparent p-4 max-h-40 focus:outline-none resize-none text-sm leading-relaxed text-zinc-900 dark:text-zinc-100"
                  rows={1}
                  style={{ minHeight: '60px' }}
                />
                
                <div className="flex justify-between items-center p-3 border-t border-zinc-100 dark:border-zinc-800/50 bg-zinc-50/50 dark:bg-zinc-900/50">
                   <div className="flex items-center gap-3 text-[10px] text-zinc-400 font-mono">
                      <span>In: {Math.floor(stats.inputTokens)}</span>
                      <span className="h-3 w-px bg-zinc-300 dark:bg-zinc-700"></span>
                      <span>Out: {Math.floor(stats.outputTokens)}</span>
                   </div>
                   <div className="flex gap-2">
                     <button className="p-2.5 rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-500 transition-colors">
                       <Mic className="h-5 w-5" />
                     </button>
                     <button 
                       onClick={handleSend}
                       disabled={!input.trim()}
                       className={`p-2.5 rounded-full text-white transition-all transform active:scale-95 ${input.trim() ? 'bg-blue-600 shadow-lg shadow-blue-600/20 hover:bg-blue-700' : 'bg-zinc-300 dark:bg-zinc-700 cursor-not-allowed'}`}
                     >
                       <Send className="h-4 w-4" />
                     </button>
                   </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 3. Right Tools Panel */}
        <AnimatePresence>
          {toolsOpen && (
            <motion.div 
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 340, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              className="border-l border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 h-full flex flex-col flex-shrink-0 z-20"
            >
              {/* Header */}
              <div className="h-16 flex items-center justify-between px-5 border-b border-zinc-200 dark:border-zinc-800">
                <span className="font-semibold text-sm flex items-center gap-2">
                  <Server className="h-4 w-4 text-zinc-500" /> System Monitor
                </span>
                <button onClick={() => setToolsOpen(false)} className="p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg text-zinc-500">
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Tabs */}
              <div className="flex p-1 mx-4 mt-4 bg-zinc-100 dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800">
                {['monitor', 'rag', 'trace'].map(tab => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`flex-1 py-1.5 text-xs font-medium rounded-md capitalize transition-all ${
                      activeTab === tab 
                      ? 'bg-white dark:bg-zinc-800 shadow-sm text-zinc-900 dark:text-zinc-100' 
                      : 'text-zinc-500 hover:text-zinc-700'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-6">
                
                {/* Agent Monitor */}
                {activeTab === 'monitor' && (
                  <div className="space-y-4">
                    {currentAgentStates.map((agent) => (
                      <div key={agent.id} className="bg-white dark:bg-zinc-900 p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 shadow-sm">
                        <div className="flex justify-between items-center mb-3">
                          <div className="flex items-center gap-2">
                            <div className={`w-2.5 h-2.5 rounded-full ${agent.status === 'working' ? 'bg-green-500 animate-pulse' : agent.status === 'waiting' ? 'bg-amber-500' : 'bg-zinc-300'}`} />
                            <span className="text-sm font-bold">{agent.name}</span>
                          </div>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full uppercase font-bold tracking-wider ${agent.status === 'working' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800'}`}>
                            {agent.status}
                          </span>
                        </div>
                        <div className="w-full bg-zinc-100 dark:bg-zinc-800 h-2 rounded-full overflow-hidden mb-2">
                          <motion.div 
                            className={`h-full ${agent.color}`} 
                            animate={{ width: `${agent.progress}%` }}
                            transition={{ duration: 0.5 }}
                          />
                        </div>
                        <div className="flex justify-between text-[10px] text-zinc-400 font-mono">
                           <span>{agent.role}</span>
                           <span>{agent.progress}%</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* RAG Controls */}
                {activeTab === 'rag' && (
                  <div className="space-y-6">
                    <div className="p-4 bg-blue-50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-800/50 rounded-xl border-dashed">
                      <div className="flex flex-col items-center justify-center text-center gap-2">
                        <div className="p-3 bg-white dark:bg-zinc-900 rounded-full shadow-sm">
                          <File className="h-6 w-6 text-blue-500" />
                        </div>
                        <h3 className="text-sm font-bold text-zinc-700 dark:text-zinc-200">Knowledge Base</h3>
                        <p className="text-xs text-zinc-500 px-4">Upload PDFs, Docs, or text files to ground the research.</p>
                        <button className="mt-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors w-full">
                          Upload Document
                        </button>
                      </div>
                    </div>
                    
                    <div className="space-y-4">
                      <div>
                        <div className="flex justify-between mb-2">
                          <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">Chunk Size</label>
                          <span className="text-xs text-zinc-500 font-mono">500 tokens</span>
                        </div>
                        <input type="range" className="w-full h-1.5 bg-zinc-200 dark:bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-blue-600" />
                      </div>
                      <div>
                        <div className="flex justify-between mb-2">
                           <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">Similarity Threshold</label>
                           <span className="text-xs text-zinc-500 font-mono">0.75</span>
                        </div>
                        <input type="range" className="w-full h-1.5 bg-zinc-200 dark:bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-blue-600" />
                      </div>
                    </div>
                  </div>
                )}

                {/* Trace Graph */}
                {activeTab === 'trace' && (
                  <div className="relative pl-4 space-y-0">
                    <div className="absolute left-6 top-2 bottom-4 w-0.5 bg-zinc-200 dark:bg-zinc-800"></div>
                    {[
                      { title: 'User Query', sub: 'Input Processing', time: '0.1s' },
                      { title: 'Decomposition', sub: 'Coordinator Agent', time: '0.4s' },
                      { title: 'Web Search', sub: 'Retriever (3 sources)', time: '1.2s' },
                      { title: 'Fact Check', sub: 'Verification Agent', time: '0.8s' },
                      { title: 'Synthesis', sub: 'Formatter Agent', time: '0.5s' }
                    ].map((node, i) => (
                      <div key={i} className="relative pl-8 py-3 group">
                        <div className={`absolute left-[20px] top-4 w-3 h-3 rounded-full border-2 bg-white dark:bg-zinc-900 z-10 ${i === 2 ? 'border-blue-500 animate-pulse' : 'border-zinc-300 dark:border-zinc-700'}`} />
                        <div className="bg-zinc-50 dark:bg-zinc-900/50 p-3 rounded-lg border border-zinc-100 dark:border-zinc-800/50 hover:border-blue-200 transition-colors">
                          <div className="flex justify-between items-start">
                             <div className="text-xs font-bold text-zinc-700 dark:text-zinc-200">{node.title}</div>
                             <span className="text-[10px] font-mono text-zinc-400">{node.time}</span>
                          </div>
                          <div className="text-[10px] text-zinc-500 mt-1">{node.sub}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}