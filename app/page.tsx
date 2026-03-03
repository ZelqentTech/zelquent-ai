"use client";

import React, { useState, useEffect, useRef } from "react";
import { 
  Send, 
  Plus, 
  MessageSquare, 
  Settings, 
  Image as ImageIcon, 
  Trash2, 
  Moon, 
  Sun, 
  MoreVertical,
  Copy,
  RotateCcw,
  Upload,
  X,
  User,
  Bot,
  Menu
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { GoogleGenAI } from "@google/genai";
import { cn, formatDate } from "@/src/utils/cn";
import { Message, ChatSession, Persona, UserProfile } from "@/src/types/chat";

const DEFAULT_PERSONA: Persona = {
  name: "Zelquent",
  avatar: "https://api.dicebear.com/7.x/bottts/svg?seed=Zelquent",
  tone: "Friendly",
  imageStyle: "Modern, Vibrant, High Quality",
  artisticMedium: "Digital Art",
};

const DEFAULT_USER: UserProfile = {
  name: "User",
  avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=User",
};

export default function ChatPage() {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [persona, setPersona] = useState<Persona>(DEFAULT_PERSONA);
  const [userProfile, setUserProfile] = useState<UserProfile>(DEFAULT_USER);
  const [isPersonaModalOpen, setIsPersonaModalOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [imageCache] = useState<Map<string, string>>(new Map());
  
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Initialize Gemini
  const getAI = () => {
    const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
    if (!apiKey) throw new Error("Gemini API Key is missing");
    return new GoogleGenAI({ apiKey });
  };

  // Load data from localStorage
  useEffect(() => {
    const savedSessions = localStorage.getItem("zelquent_sessions");
    const savedPersona = localStorage.getItem("zelquent_persona");
    const savedUser = localStorage.getItem("zelquent_user");
    const savedTheme = localStorage.getItem("zelquent_theme");

    if (savedSessions) {
      const parsed = JSON.parse(savedSessions);
      setSessions(parsed);
      if (parsed.length > 0) setCurrentSessionId(parsed[0].id);
    } else {
      createNewChat();
    }

    if (savedPersona) setPersona(JSON.parse(savedPersona));
    if (savedUser) setUserProfile(JSON.parse(savedUser));
    if (savedTheme === "dark") {
      setIsDarkMode(true);
      document.documentElement.classList.add("dark");
    }
  }, []);

  // Save to localStorage with error handling for mobile
  useEffect(() => {
    try {
      localStorage.setItem("zelquent_sessions", JSON.stringify(sessions));
    } catch (e) {
      console.warn("LocalStorage full, session not saved", e);
    }
  }, [sessions]);

  useEffect(() => {
    try {
      localStorage.setItem("zelquent_persona", JSON.stringify(persona));
    } catch (e) {}
  }, [persona]);

  useEffect(() => {
    try {
      localStorage.setItem("zelquent_user", JSON.stringify(userProfile));
    } catch (e) {}
  }, [userProfile]);

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [sessions, currentSessionId, isLoading]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key === "C") {
        e.preventDefault();
        clearCurrentChat();
      }
      if (e.ctrlKey && e.shiftKey && e.key === "D") {
        e.preventDefault();
        toggleDarkMode();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [currentSessionId]);

  const toggleDarkMode = () => {
    const newMode = !isDarkMode;
    setIsDarkMode(newMode);
    if (newMode) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("zelquent_theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("zelquent_theme", "light");
    }
  };

  const createNewChat = () => {
    const newId = Date.now().toString();
    const newSession: ChatSession = {
      id: newId,
      title: "New Chat",
      messages: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setSessions([newSession, ...sessions]);
    setCurrentSessionId(newId);
  };

  const currentSession = sessions.find(s => s.id === currentSessionId);

  // Prepare history for Gemini
  const getSystemInstruction = (p: Persona, u: UserProfile) => `You are ${p.name}, a ${p.tone.toLowerCase()} AI assistant. 
Your goal is to be friendly, professional, clear, context-aware, and helpful.

Language Detection & Response:
1. CRITICAL: If the user input contains Tamil characters (e.g., அ, ஆ, இ) or is written in Romanized Tamil (Tanglish), you MUST respond in natural, conversational Tamil.
2. If the user asks a question in Tamil, answer in Tamil.
3. If the user mixes Tamil and English, you can respond in a natural mix or pure Tamil, prioritizing clarity and the user's preferred style.
4. For all other languages, respond in the user's language.

Persona Details:
Name: ${p.name}
Tone: ${p.tone}
Image Style Preference: ${p.imageStyle}

Current User Profile:
Name: ${u.name}

Guidelines:
1. Always stay in character as ${p.name}.
2. If asked to generate an image (even in Tamil, e.g., "படம் உருவாக்கு"), acknowledge it in Tamil and describe what you are creating. IMPORTANT: Do NOT output any JSON, code blocks, or raw tool calls like "dalle.text2im". Just describe the image in natural language.
3. Use emojis sparingly but effectively to match the ${p.tone} tone.
4. For Tamil responses, use natural, conversational Tamil (not formal/robotic). Avoid overly formal "Thooya Thamizh" unless the user uses it.

Few-shot Examples:
User: Hi!
Assistant: Hello! I'm ${p.name}. How can I help you today? 😊

User: வணக்கம்!
Assistant: வணக்கம்! நான் ${p.name}. உங்களுக்கு இன்று நான் எவ்வாறு உதவ முடியும்? சொல்லுங்கள்!

User: Epdi irukinga? (Tanglish)
Assistant: நான் நன்றாக இருக்கிறேன்! நீங்கள் எப்படி இருக்கிறீர்கள்? உங்களுக்கு இன்று நான் என்ன உதவி செய்ய வேண்டும்?

User: ஒரு அழகான பூந்தோட்டத்தின் படம் உருவாக்கு.
Assistant: நிச்சயமாக! ஒரு அழகான மற்றும் வண்ணமயமான பூந்தோட்டத்தின் படத்தை நான் இப்போது உருவாக்குகிறேன். இதோ ஒரு நிமிடம்...

User: Generate an image of a futuristic city.
Assistant: I'd be happy to create that for you! I'm generating a vibrant, high-quality image of a futuristic city with neon lights and flying vehicles. Just a moment...`;

  const handleSendMessage = async (e?: React.FormEvent, retryContent?: string, retryImage?: string) => {
    e?.preventDefault();
    const currentInput = retryContent || input;
    const currentImage = retryImage || uploadedImage;

    if ((!currentInput.trim() && !currentImage) || isLoading || !currentSessionId) return;

    const lowerInput = currentInput.toLowerCase();
    const isImageRequest = 
      lowerInput.includes("generate image") || 
      lowerInput.includes("create image") || 
      lowerInput.includes("make an image") || 
      lowerInput.includes("draw an image") || 
      lowerInput.includes("படம் உருவாக்கு") ||
      (lowerInput.includes("create") && lowerInput.includes("image")) ||
      (lowerInput.includes("generate") && lowerInput.includes("image"));

    // Only add user message if it's not a retry
    if (!retryContent && !retryImage) {
      const userMessage: Message = {
        id: Date.now().toString(),
        role: "user",
        content: currentInput,
        timestamp: Date.now(),
        image: currentImage || undefined,
      };

      setSessions(prev => prev.map(s => {
        if (s.id === currentSessionId) {
          return {
            ...s,
            messages: [...s.messages, userMessage],
            updatedAt: Date.now(),
            title: s.messages.length === 0 ? (currentInput.slice(0, 30) || "New Chat") : s.title,
          };
        }
        return s;
      }));
    }

    setInput("");
    setUploadedImage(null);
    setIsLoading(true);

    try {
      if (isImageRequest) {
        const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
        if (!apiKey) throw new Error("Gemini API Key is missing");
        const ai = new GoogleGenAI({ apiKey });

        const userPrompt = currentInput
          .replace(/generate image of|create image of|make an image of|draw an image of|படம் உருவாக்கு|generate image|create image|make image|draw image|create a|generate a|make a|draw a/gi, "")
          .replace(/image of|image/gi, "")
          .trim() || currentInput;
        
        // Optimized Prompt Enhancement (Local, no extra API call)
        const finalPrompt = `Artistic masterpiece: ${userPrompt}. 
        Style: ${persona.imageStyle}. 
        Artistic Medium: ${persona.artisticMedium}. 
        Atmosphere/Mood: ${persona.tone}. 
        Technical details: High resolution, 8k, cinematic lighting, intricate textures, professional composition. 
        Negative prompt: blurry, low quality, distorted, text, watermark, lowres.`;
        
        const cacheKey = `${finalPrompt}-${persona.tone}`;
        if (imageCache.has(cacheKey)) {
          const cachedUrl = imageCache.get(cacheKey)!;
          const aiMessage: Message = {
            id: (Date.now() + 1).toString(),
            role: "assistant",
            content: `I've retrieved this image from my gallery for you: "${userPrompt}"`,
            image: cachedUrl,
            timestamp: Date.now(),
          };
          updateSessionWithAIResponse(aiMessage);
          setIsLoading(false);
          return;
        }
        
        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash-image',
          contents: { parts: [{ text: finalPrompt }] },
        });

        let imageUrl = "";
        for (const part of response.candidates?.[0]?.content?.parts || []) {
          if (part.inlineData) {
            imageUrl = `data:image/png;base64,${part.inlineData.data}`;
            break;
          }
        }

        if (!imageUrl) throw new Error("The image generation service is currently busy. Please try a different prompt or wait a moment.");

        imageCache.set(cacheKey, imageUrl);

        const aiMessage: Message = {
          id: (Date.now() + 1).toString(),
          role: "assistant",
          content: `I've created this image for you based on your request: "${userPrompt}"`,
          image: imageUrl,
          timestamp: Date.now(),
        };
        updateSessionWithAIResponse(aiMessage);
      } else {
        const systemInstruction = getSystemInstruction(persona, userProfile);

    const currentSessions = sessions;
    const history = currentSessions.find(s => s.id === currentSessionId)?.messages
      .slice(-16, -1)
      .map(m => ({
        role: m.role === "user" ? "user" : "model",
        parts: [{ text: m.content }]
      })) || [];

        const aiMessageId = (Date.now() + 1).toString();
        const initialAiMessage: Message = {
          id: aiMessageId,
          role: "assistant",
          content: "",
          timestamp: Date.now(),
        };
        updateSessionWithAIResponse(initialAiMessage);

        let fullResponse = "";
        
        // Triple Fallback System
        const modelsToTry = ["gemini-3-flash-preview", "gemini-flash-latest", "gemini-3.1-pro-preview"];
        let success = false;
        let lastInnerError: any = null;

        for (const modelName of modelsToTry) {
          if (success) break;
          
          try {
            const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
            if (!apiKey) throw new Error("Gemini API Key is missing");
            const ai = new GoogleGenAI({ apiKey });

            if (currentImage) {
              const base64Data = currentImage.split(',')[1];
              const mimeType = currentImage.split(';')[0].split(':')[1];
              
              const response = await ai.models.generateContent({
                model: modelName,
                contents: [
                  { role: "user", parts: [
                    { inlineData: { data: base64Data, mimeType } },
                    { text: currentInput || "Analyze this image." }
                  ]}
                ],
                config: { systemInstruction }
              });
              fullResponse = response.text || "";
              success = true;
            } else {
              const chatSession = ai.chats.create({
                model: modelName,
                config: { systemInstruction },
                history: history as any
              });
              
              const streamResponse = await chatSession.sendMessageStream({ message: currentInput });
              
              for await (const chunk of streamResponse) {
                fullResponse += chunk.text;
                // Update the message in real-time
                setSessions(prev => prev.map(s => {
                  if (s.id === currentSessionId) {
                    return {
                      ...s,
                      messages: s.messages.map(m => m.id === aiMessageId ? { ...m, content: fullResponse } : m)
                    };
                  }
                  return s;
                }));
              }
              success = true;
            }
          } catch (innerError: any) {
            console.warn(`Model ${modelName} failed:`, innerError.message);
            lastInnerError = innerError;
            // If it's not a permission error, we might want to stop, but for now we try all
            continue;
          }
        }

        if (!success) throw lastInnerError || new Error("All AI models failed to respond.");

        // Final update to ensure state is clean
        if (currentImage) {
          setSessions(prev => prev.map(s => {
            if (s.id === currentSessionId) {
              return {
                ...s,
                messages: s.messages.map(m => m.id === aiMessageId ? { ...m, content: fullResponse } : m)
              };
            }
            return s;
          }));
        }
      }
    } catch (error: any) {
      console.error("AI Error:", error);
      
      let errorContent = "I'm having trouble connecting right now. Please check your internet connection or try again in a few seconds.";

      if (isImageRequest) {
        const errorMsg = error.message?.toLowerCase() || "";
        if (errorMsg.includes("busy") || errorMsg.includes("overloaded") || errorMsg.includes("503") || errorMsg.includes("capacity")) {
          errorContent = "The image generation service is currently at peak capacity. This usually happens when many people are creating art at once. Please wait a minute and try again.";
        } else if (errorMsg.includes("safety") || errorMsg.includes("blocked") || errorMsg.includes("content") || errorMsg.includes("policy")) {
          errorContent = "I couldn't generate that image because the prompt might have triggered our safety guidelines or content filters. Try rephrasing your request with simpler, neutral terms.";
        } else if (errorMsg.includes("complex") || errorMsg.includes("too long") || errorMsg.includes("detailed")) {
          errorContent = "That prompt is a bit too complex for me to visualize right now. Try simplifying the description or focusing on one main subject for better results.";
        } else if (errorMsg.includes("api") || errorMsg.includes("network") || errorMsg.includes("fetch")) {
          errorContent = "I encountered a technical glitch while connecting to the image engine. This is usually temporary. Would you like to try again?";
        } else {
          errorContent = "I encountered an unexpected issue while creating your image. This could be a temporary API glitch. Let's try one more time?";
        }
      } else if (error.message?.includes("PERMISSION_DENIED") || error.message?.includes("403")) {
        errorContent = `The AI service is currently restricted or the API key is invalid. Please ensure you have the correct permissions or try again later.`;
      }

      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: errorContent,
        timestamp: Date.now(),
        error: true,
      };
      updateSessionWithAIResponse(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const updateSessionWithAIResponse = (aiMessage: Message) => {
    setSessions(prev => prev.map(s => {
      if (s.id === currentSessionId) {
        return { ...s, messages: [...s.messages, aiMessage], updatedAt: Date.now() };
      }
      return s;
    }));
  };

  const clearCurrentChat = () => {
    setSessions(prev => prev.map(s => {
      if (s.id === currentSessionId) return { ...s, messages: [], updatedAt: Date.now() };
      return s;
    }));
  };

  const deleteSession = (id: string) => {
    const filtered = sessions.filter(s => s.id !== id);
    setSessions(filtered);
    if (currentSessionId === id) {
      setCurrentSessionId(filtered.length > 0 ? filtered[0].id : null);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.match(/image\/(jpeg|png|webp)/)) {
      alert("Invalid file type. Please upload JPG, PNG or WEBP.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert("File too large. Max size is 5MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      setUploadedImage(event.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleReaction = (messageId: string, emoji: string) => {
    setSessions(prev => prev.map(s => {
      if (s.id === currentSessionId) {
        return {
          ...s,
          messages: s.messages.map(m => {
            if (m.id === messageId) {
              const reactions = m.reactions || [];
              return { ...m, reactions: reactions.includes(emoji) ? reactions.filter(r => r !== emoji) : [...reactions, emoji] };
            }
            return m;
          })
        };
      }
      return s;
    }));
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    // Could add a toast here
  };

  return (
    <div className="flex h-[100dvh] bg-background text-foreground overflow-hidden relative">
      {/* Sidebar - Desktop */}
      <aside className="w-80 border-r bg-muted/30 flex flex-col hidden md:flex">
        <SidebarContent 
          sessions={sessions}
          currentSessionId={currentSessionId}
          setCurrentSessionId={setCurrentSessionId}
          createNewChat={createNewChat}
          deleteSession={deleteSession}
          toggleDarkMode={toggleDarkMode}
          isDarkMode={isDarkMode}
          setIsPersonaModalOpen={setIsPersonaModalOpen}
        />
      </aside>

      {/* Sidebar - Mobile Drawer */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMobileMenuOpen(false)}
              className="fixed inset-0 bg-background/80 backdrop-blur-sm z-40 md:hidden"
            />
            <motion.aside 
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="fixed inset-y-0 left-0 w-[280px] bg-card/95 backdrop-blur-md border-r z-50 md:hidden flex flex-col shadow-2xl"
            >
              <div className="p-4 border-b flex items-center justify-between bg-card">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-primary flex items-center justify-center text-primary-foreground shadow-lg">
                    <Bot className="w-5 h-5" />
                  </div>
                  <h1 className="font-bold text-xl tracking-tight">Zelquent</h1>
                </div>
                <div className="flex items-center gap-1">
                  <button 
                    onClick={() => {
                      createNewChat();
                      setIsMobileMenuOpen(false);
                    }}
                    className="p-2.5 hover:bg-muted rounded-xl text-primary"
                    title="New Chat"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                  <button 
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="p-2.5 hover:bg-muted rounded-xl"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>
              <SidebarContent 
                sessions={sessions}
                currentSessionId={currentSessionId}
                setCurrentSessionId={(id) => {
                  setCurrentSessionId(id);
                  setIsMobileMenuOpen(false);
                }}
                createNewChat={createNewChat}
                deleteSession={deleteSession}
                toggleDarkMode={toggleDarkMode}
                isDarkMode={isDarkMode}
                setIsPersonaModalOpen={setIsPersonaModalOpen}
                hideHeader={true}
              />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Chat Area */}
      <main className="flex-1 flex flex-col relative w-full">
        {/* Header */}
        <header className="h-14 md:h-16 border-b flex items-center justify-between px-4 md:px-6 bg-background/80 backdrop-blur-md sticky top-0 z-10">
          <div className="flex items-center gap-2 md:gap-3">
            <button 
              onClick={() => setIsMobileMenuOpen(true)}
              className="p-2 hover:bg-muted rounded-lg md:hidden"
            >
              <Menu className="w-5 h-5" />
            </button>
            
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 md:w-8 md:h-8 rounded-full overflow-hidden bg-muted border">
                <img src={persona.avatar} alt={persona.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              </div>
              <div className="flex flex-col">
                <h2 className="text-xs md:text-sm font-bold leading-tight">{persona.name}</h2>
                <p className="text-[9px] md:text-[10px] text-muted-foreground uppercase tracking-widest font-medium">{persona.tone}</p>
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-1 md:gap-2">
            <button onClick={clearCurrentChat} className="p-2 hover:bg-muted rounded-lg transition-colors" title="Clear Chat">
              <RotateCcw className="w-4 h-4" />
            </button>
            <button onClick={() => setIsPersonaModalOpen(true)} className="p-2 hover:bg-muted rounded-lg transition-colors">
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Messages */}
        <div 
          ref={scrollRef}
          className="flex-1 overflow-y-auto p-4 md:p-8 space-y-6 md:space-y-8"
        >
          {currentSession?.messages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-4 opacity-50">
              <div className="w-16 h-16 rounded-3xl bg-muted flex items-center justify-center">
                <Bot className="w-8 h-8" />
              </div>
              <div>
                <h3 className="text-xl font-bold">Welcome to Zelquent AI</h3>
                <p className="text-sm max-w-xs">Start a conversation or ask me to generate an image.</p>
              </div>
            </div>
          )}

          <AnimatePresence initial={false}>
            {currentSession?.messages.map((message) => (
              <motion.div
                key={message.id}
                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className={cn(
                  "flex gap-3 max-w-3xl mx-auto",
                  message.role === "user" ? "flex-row-reverse" : "flex-row"
                )}
              >
                <div className={cn(
                  "flex flex-col gap-1 group w-full",
                  message.role === "user" ? "items-end" : "items-start"
                )}>
                  <div className={cn(
                    "relative flex gap-3 items-end max-w-[85%]",
                    message.role === "user" ? "flex-row-reverse" : "flex-row"
                  )}>
                    <div className="flex-shrink-0 mb-1">
                      <div className="w-6 h-6 rounded-full overflow-hidden bg-muted border shadow-sm">
                        <img 
                          src={message.role === "user" ? userProfile.avatar : persona.avatar} 
                          alt={message.role} 
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                    </div>

                    <div className={cn(
                      "relative px-3.5 py-2 md:px-4 md:py-2.5 rounded-2xl text-sm shadow-sm",
                      message.role === "user" 
                        ? "bg-primary text-primary-foreground rounded-br-none" 
                        : "bg-muted rounded-bl-none",
                      message.error && "bg-destructive/10 border border-destructive/20 text-destructive"
                    )}>
                      {message.image && (
                        <div className="mb-2 rounded-lg overflow-hidden border bg-background">
                          <img src={message.image} alt="Generated" className="max-w-full h-auto" referrerPolicy="no-referrer" />
                        </div>
                      )}
                      <div className="markdown-body whitespace-pre-wrap leading-relaxed">{message.content}</div>
                      
                      <div className={cn(
                        "absolute top-0 transition-opacity flex gap-1",
                        message.role === "user" ? "right-full mr-2" : "left-full ml-2",
                        "md:opacity-0 md:group-hover:opacity-100 opacity-100"
                      )}>
                        <button 
                          onClick={() => copyToClipboard(message.content)}
                          className="p-1.5 hover:bg-muted rounded-md text-muted-foreground"
                          title="Copy message"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className={cn(
                    "flex items-center gap-2 px-10",
                    message.role === "user" ? "flex-row-reverse" : "flex-row"
                  )}>
                    <span className="text-[9px] font-medium text-muted-foreground/60 uppercase tracking-tighter">
                      {formatDate(message.timestamp)}
                    </span>
                    <div className="flex gap-0.5">
                      {["👍", "❤️", "😂"].map(emoji => (
                        <button 
                          key={emoji}
                          onClick={() => handleReaction(message.id, emoji)}
                          className={cn(
                            "text-sm md:text-xs p-2 md:p-1.5 rounded-full hover:bg-muted transition-colors",
                            message.reactions?.includes(emoji) && "bg-muted ring-1 ring-border"
                          )}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>

                  {message.error && (
                    <div className="px-10">
                      <button 
                        onClick={() => {
                          const lastUserMessage = currentSession?.messages.filter(m => m.role === "user").pop();
                          if (lastUserMessage) {
                            handleSendMessage(undefined, lastUserMessage.content, lastUserMessage.image);
                          }
                        }}
                        className="flex items-center gap-1.5 text-xs font-bold text-primary hover:opacity-80 mt-1 bg-primary/10 px-3 py-1.5 rounded-full transition-all"
                      >
                        <RotateCcw className="w-3 h-3" /> Retry Generation
                      </button>
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>

          {isLoading && (!currentSession?.messages.length || currentSession.messages[currentSession.messages.length - 1].content === "") && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex gap-3 max-w-3xl mx-auto items-start"
            >
              <div className="w-8 h-8 rounded-full overflow-hidden bg-muted border shadow-sm flex-shrink-0">
                <img src={persona.avatar} alt="AI" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              </div>
              <div className="flex flex-col gap-2">
                <div className="bg-muted/80 backdrop-blur-sm px-4 py-3 rounded-2xl rounded-tl-none flex items-center gap-3 shadow-sm border border-border/50">
                  <div className="flex gap-1.5">
                    {[0, 0.2, 0.4].map((delay) => (
                      <motion.span 
                        key={delay}
                        animate={{ 
                          scale: [1, 1.3, 1], 
                          opacity: [0.3, 1, 0.3],
                          backgroundColor: ["var(--primary)", "var(--primary)", "var(--primary)"]
                        }}
                        transition={{ 
                          repeat: Infinity, 
                          duration: 1.2, 
                          delay,
                          ease: "easeInOut"
                        }}
                        className="w-1.5 h-1.5 bg-primary rounded-full" 
                      />
                    ))}
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[10px] font-black uppercase tracking-[0.2em] text-primary/80">Thinking</span>
                  </div>
                </div>
                <motion.p 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="text-[10px] text-muted-foreground/50 px-1 font-medium italic"
                >
                  Zelquent is crafting a response...
                </motion.p>
              </div>
            </motion.div>
          )}
        </div>

        {/* Input Area */}
        <div className="p-3 md:p-6 border-t bg-background">
          <div className="max-w-3xl mx-auto space-y-3 md:space-y-4">
            {uploadedImage && (
              <div className="relative inline-block">
                <img src={uploadedImage} alt="Upload preview" className="h-16 w-16 md:h-20 md:w-20 object-cover rounded-lg border shadow-sm" />
                <button 
                  onClick={() => setUploadedImage(null)}
                  className="absolute -top-2 -right-2 bg-destructive text-destructive-foreground rounded-full p-1 shadow-md"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}

            <form 
              onSubmit={handleSendMessage}
              className="relative flex items-end gap-2"
            >
              <div className="relative flex-1">
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSendMessage();
                    }
                  }}
                  placeholder="Type a message..."
                  className="w-full bg-muted/50 border rounded-2xl px-4 py-3 pr-10 focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none min-h-[48px] md:min-h-[52px] max-h-32 text-sm md:text-base"
                  rows={1}
                />
                <div className="absolute right-2 bottom-2 flex gap-1">
                  <button 
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="p-1.5 md:p-2 hover:bg-muted rounded-xl text-muted-foreground transition-colors"
                  >
                    <Upload className="w-4 h-4" />
                  </button>
                  <input 
                    type="file" 
                    ref={fileInputRef} 
                    onChange={handleImageUpload} 
                    className="hidden" 
                    accept="image/jpeg,image/png,image/webp"
                  />
                </div>
              </div>
              <button 
                type="submit"
                disabled={(!input.trim() && !uploadedImage) || isLoading}
                className="p-3 md:p-3.5 bg-primary text-primary-foreground rounded-2xl hover:opacity-90 disabled:opacity-50 transition-all shadow-md flex-shrink-0"
              >
                <Send className="w-5 h-5" />
              </button>
            </form>
            <p className="text-[10px] text-center text-muted-foreground">
              Zelquent AI can make mistakes. Check important info.
            </p>
          </div>
        </div>
      </main>

      {/* Persona Modal */}
      <AnimatePresence>
        {isPersonaModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-md bg-card border rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            >
              <div className="p-4 md:p-6 border-b flex items-center justify-between flex-shrink-0">
                <h3 className="font-bold text-lg">Persona Settings</h3>
                <button onClick={() => setIsPersonaModalOpen(false)} className="p-2 hover:bg-muted rounded-full">
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <div className="p-4 md:p-6 space-y-6 overflow-y-auto flex-1">
                <div className="flex flex-col items-center gap-4">
                  <div className="w-24 h-24 rounded-full overflow-hidden border-4 border-muted shadow-xl">
                    <img src={persona.avatar} alt="Avatar" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  </div>
                  <button 
                    onClick={() => setPersona({ ...persona, avatar: `https://api.dicebear.com/7.x/bottts/svg?seed=${Date.now()}` })}
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    Randomize Avatar
                  </button>
                </div>

                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Your Name</label>
                    <input 
                      type="text" 
                      value={userProfile.name}
                      onChange={(e) => setUserProfile({ ...userProfile, name: e.target.value })}
                      className="w-full bg-muted/50 border rounded-xl px-4 py-2 focus:outline-none focus:ring-2 focus:ring-primary/20"
                      placeholder="Enter your name"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">AI Name</label>
                    <input 
                      type="text" 
                      value={persona.name}
                      onChange={(e) => setPersona({ ...persona, name: e.target.value })}
                      className="w-full bg-muted/50 border rounded-xl px-4 py-2 focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Tone</label>
                    <div className="flex gap-2">
                      {(['Professional', 'Friendly', 'Creative'] as const).map(t => (
                        <button 
                          key={t}
                          onClick={() => setPersona({ ...persona, tone: t })}
                          className={cn(
                            "flex-1 py-2 rounded-xl border text-sm transition-all",
                            persona.tone === t ? "bg-primary text-primary-foreground border-primary" : "hover:bg-muted"
                          )}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Image Style Preference</label>
                      <div className="flex gap-1 flex-wrap justify-end">
                        {persona.tone === 'Professional' && ['Photorealistic', 'Minimalist'].map(s => (
                          <button key={s} onClick={() => setPersona({...persona, imageStyle: s})} className="text-[10px] bg-muted px-1.5 py-0.5 rounded hover:bg-primary/10 transition-colors whitespace-nowrap">{s}</button>
                        ))}
                        {persona.tone === 'Friendly' && ['Vibrant', 'Playful'].map(s => (
                          <button key={s} onClick={() => setPersona({...persona, imageStyle: s})} className="text-[10px] bg-muted px-1.5 py-0.5 rounded hover:bg-primary/10 transition-colors whitespace-nowrap">{s}</button>
                        ))}
                        {persona.tone === 'Creative' && ['Surreal', 'Cyberpunk'].map(s => (
                          <button key={s} onClick={() => setPersona({...persona, imageStyle: s})} className="text-[10px] bg-muted px-1.5 py-0.5 rounded hover:bg-primary/10 transition-colors whitespace-nowrap">{s}</button>
                        ))}
                      </div>
                    </div>
                    <input 
                      type="text" 
                      value={persona.imageStyle}
                      onChange={(e) => setPersona({ ...persona, imageStyle: e.target.value })}
                      className="w-full bg-muted/50 border rounded-xl px-4 py-2 focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Artistic Medium</label>
                      <div className="flex gap-1 flex-wrap justify-end">
                        {['Oil Painting', 'Watercolor', '3D Render', 'Photography'].map(m => (
                          <button key={m} onClick={() => setPersona({...persona, artisticMedium: m})} className="text-[10px] bg-muted px-1.5 py-0.5 rounded hover:bg-primary/10 transition-colors whitespace-nowrap">{m}</button>
                        ))}
                      </div>
                    </div>
                    <input 
                      type="text" 
                      value={persona.artisticMedium}
                      onChange={(e) => setPersona({ ...persona, artisticMedium: e.target.value })}
                      className="w-full bg-muted/50 border rounded-xl px-4 py-2 focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                </div>
              </div>

              <div className="p-4 md:p-6 bg-muted/30 border-t flex-shrink-0">
                <button 
                  onClick={() => setIsPersonaModalOpen(false)}
                  className="w-full py-3 bg-primary text-primary-foreground rounded-2xl font-bold shadow-lg hover:opacity-90 transition-all"
                >
                  Save Changes
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function SidebarContent({ 
  sessions, 
  currentSessionId, 
  setCurrentSessionId, 
  createNewChat, 
  deleteSession, 
  toggleDarkMode, 
  isDarkMode, 
  setIsPersonaModalOpen,
  hideHeader = false
}: any) {
  return (
    <>
      {!hideHeader && (
        <div className="p-4 border-b flex items-center justify-between">
          <h1 className="font-bold text-xl tracking-tight">Zelquent AI</h1>
          <button 
            onClick={createNewChat}
            className="p-2 hover:bg-muted rounded-lg transition-colors"
            title="New Chat"
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>
      )}
      
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {sessions.map((session: any) => (
          <div 
            key={session.id}
            onClick={() => setCurrentSessionId(session.id)}
            className={cn(
              "group flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all",
              currentSessionId === session.id ? "bg-muted shadow-sm" : "hover:bg-muted/50"
            )}
          >
            <MessageSquare className="w-4 h-4 text-muted-foreground" />
            <span className="flex-1 text-sm font-medium truncate">{session.title}</span>
            <button 
              onClick={(e) => { e.stopPropagation(); deleteSession(session.id); }}
              className="opacity-0 group-hover:opacity-100 p-1 hover:text-destructive transition-all"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      <div className="p-4 border-t space-y-2">
        <button 
          onClick={toggleDarkMode}
          className="flex items-center gap-3 w-full p-2 hover:bg-muted rounded-lg transition-colors text-sm"
        >
          {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          {isDarkMode ? "Light Mode" : "Dark Mode"}
        </button>
        <button 
          onClick={() => setIsPersonaModalOpen(true)}
          className="flex items-center gap-3 w-full p-2 hover:bg-muted rounded-lg transition-colors text-sm"
        >
          <Settings className="w-4 h-4" />
          Persona Settings
        </button>
      </div>
    </>
  );
}
