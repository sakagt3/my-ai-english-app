"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Clock3, Mic, Square } from "lucide-react";

type Topic = {
  id: string;
  title: string;
  description: string;
  category: "DAILY LIFE" | "BUSINESS" | "TRAVEL" | "HOBBY";
};

type Message = {
  id: string;
  role: "user" | "assistant";
  text: string;
  pending?: boolean;
};

type SampleArticle = {
  title: string;
  body: string;
  sourceUrl: string;
};

type TopicInsight = {
  summary: string;
  targetWords: Array<{ word: string; meaning: string }>;
  iceBreaker: string;
};

type Language = "en" | "ja";

const topics: Topic[] = [
  {
    id: "daily-life",
    title: "Daily Life",
    description: "Talk about routines, food, and weekend plans.",
    category: "DAILY LIFE",
  },
  {
    id: "business",
    title: "Business",
    description: "Practice meetings, negotiation, and presentations.",
    category: "BUSINESS",
  },
  {
    id: "travel",
    title: "Travel",
    description: "Use useful travel phrases and scenario practice.",
    category: "TRAVEL",
  },
  {
    id: "hobby",
    title: "Hobby",
    description: "Chat about music, sports, books, and creativity.",
    category: "HOBBY",
  },
];

const categoryStyle: Record<Topic["category"], string> = {
  "DAILY LIFE": "text-sky-400",
  BUSINESS: "text-violet-400",
  TRAVEL: "text-emerald-400",
  HOBBY: "text-orange-400",
};

const sampleArticles: SampleArticle[] = [
  {
    title: "OpenAI launches GPT-4.1 model family for developers",
    body: "OpenAI announced GPT-4.1 and related models focused on coding performance, improved instruction following, and stronger long-context reliability for API users.",
    sourceUrl: "https://openai.com/index/gpt-4-1/",
  },
  {
    title: "Apple introduces Apple Intelligence features",
    body: "Apple introduced Apple Intelligence with writing tools, image generation, and a redesigned Siri, emphasizing privacy with on-device and private cloud processing.",
    sourceUrl: "https://www.apple.com/apple-intelligence/",
  },
  {
    title: "Google announces Gemini updates for Workspace",
    body: "Google expanded Gemini integrations across Gmail, Docs, and other Workspace apps to help users summarize, draft, and manage tasks more efficiently.",
    sourceUrl: "https://blog.google/products/workspace/",
  },
  {
    title: "NVIDIA unveils next-generation AI chips",
    body: "NVIDIA presented new AI hardware aimed at faster model training and inference for cloud providers and enterprise AI workloads.",
    sourceUrl: "https://nvidianews.nvidia.com/news",
  },
  {
    title: "WHO publishes new physical activity guidance",
    body: "The World Health Organization highlighted simple daily movement habits, suggesting regular walking and reduced sitting time for better long-term health.",
    sourceUrl: "https://www.who.int/news-room",
  },
  {
    title: "UN Tourism reports strong recovery in global travel",
    body: "UN Tourism reported continued recovery in international arrivals, with many regions approaching or exceeding pre-pandemic travel activity.",
    sourceUrl: "https://www.unwto.org/news",
  },
  {
    title: "Microsoft Copilot expands in productivity tools",
    body: "Microsoft shared updates on Copilot features that assist with drafting, summarizing meetings, and creating content across business workflows.",
    sourceUrl: "https://blogs.microsoft.com/blog/category/ai/",
  },
  {
    title: "EU advances AI Act implementation planning",
    body: "European institutions continued work on practical implementation guidance for the AI Act, including risk-based requirements for AI systems.",
    sourceUrl: "https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai",
  },
  {
    title: "Netflix discusses recommendation system improvements",
    body: "Netflix engineering teams shared how recommendation updates and experimentation pipelines improve content discovery and personalization.",
    sourceUrl: "https://netflixtechblog.com/",
  },
  {
    title: "IKEA explores circular design and sustainability",
    body: "IKEA highlighted initiatives around circular product design, material reuse, and longer product life cycles to reduce environmental impact.",
    sourceUrl: "https://about.ikea.com/en/newsroom",
  },
];

const fetchTopicFromDB = async (): Promise<SampleArticle> => {
  const randomIndex = Math.floor(Math.random() * sampleArticles.length);
  return sampleArticles[randomIndex];
};

export default function Page() {
  const [selectedTopic, setSelectedTopic] = useState<Topic | null>(null);
  const [selectedLanguage, setSelectedLanguage] = useState<Language>("en");
  const [conversationStarted, setConversationStarted] = useState(false);
  const [todayArticle, setTodayArticle] = useState<SampleArticle | null>(null);
  const [topicInsight, setTopicInsight] = useState<TopicInsight | null>(null);
  const [isTopicInsightLoading, setIsTopicInsightLoading] = useState(false);
  const [topicInsightError, setTopicInsightError] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isListening, setIsListening] = useState(false);
  const [isAiReplying, setIsAiReplying] = useState(false);
  const [isAISpeaking, setIsAISpeaking] = useState(false);
  const [isUserStopping, setIsUserStopping] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState("");
  const [audioDetected, setAudioDetected] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState("");
  const timeoutIdsRef = useRef<number[]>([]);
  const messagesRef = useRef<Message[]>([]);
  const isAISpeakingRef = useRef(false);
  const isUserStoppingRef = useRef(false);
  const lastFinalTranscriptRef = useRef("");
  const shouldResumeListeningRef = useRef(false);
  const shouldAutoResumeAfterSpeechRef = useRef(false);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const messageEndRef = useRef<HTMLDivElement | null>(null);
  const hasStartedTopicRef = useRef(false);
  const recognitionRef = useRef<{
    start: () => void;
    stop: () => void;
    lang: string;
    continuous: boolean;
    interimResults: boolean;
    onresult: ((event: any) => void) | null;
    onerror: ((event: any) => void) | null;
    onend: (() => void) | null;
    onspeechend?: (() => void) | null;
    maxAlternatives?: number;
  } | null>(null);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const uiText = selectedLanguage === "ja"
    ? {
        startConversation: "会話を始める",
        pressMic: "マイクボタンを押して話してください。",
        preparingTopic: "今日のトピックを準備中...",
        loadingSource: "出典を読み込み中...",
        generatingWords: "ターゲット単語を生成中...",
        generatingSummary: "要約を生成中...",
        noWords: "ターゲット単語はまだありません。",
        noSummary: "要約はまだありません。",
        failedWords: "ターゲット単語の取得に失敗しました。",
        failedSummary: "要約の取得に失敗しました。",
        tapMic: "マイクを押して開始",
        pressStart: "まず会話開始ボタンを押してください",
      }
    : {
        startConversation: "Start Conversation",
        pressMic: "Press the mic button to start speaking about this topic.",
        preparingTopic: "Preparing today's topic...",
        loadingSource: "Loading source...",
        generatingWords: "Generating target words...",
        generatingSummary: "Generating summary...",
        noWords: "No target words yet.",
        noSummary: "No summary yet.",
        failedWords: "Failed to load target words.",
        failedSummary: "Failed to load summary.",
        tapMic: "Tap the mic to begin",
        pressStart: "Press Start Conversation",
      };

  const clearPendingTimeouts = () => {
    timeoutIdsRef.current.forEach((id) => window.clearTimeout(id));
    timeoutIdsRef.current = [];
  };

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    isAISpeakingRef.current = isAISpeaking;
  }, [isAISpeaking]);

  useEffect(() => {
    isUserStoppingRef.current = isUserStopping;
  }, [isUserStopping]);

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, liveTranscript, isAiReplying]);

  useEffect(() => {
    const initializeTodayTopic = async () => {
      const article = await fetchTopicFromDB();
      setTodayArticle(article);
    };

    void initializeTodayTopic();
  }, []);

  useEffect(() => {
    if (!selectedTopic || !todayArticle) return;

    let cancelled = false;
    const generateTopicInsight = async () => {
      setIsTopicInsightLoading(true);
      setTopicInsightError(null);

      try {
        const response = await fetch("/api/topic", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ article: todayArticle, language: selectedLanguage }),
        });

        if (!response.ok) {
          const errorBody = await response.text();
          throw new Error(`Topic API failed: ${response.status} ${errorBody}`);
        }

        const data = (await response.json()) as TopicInsight;
        if (cancelled) return;

        setTopicInsight({
          summary: data.summary ?? "",
          targetWords: data.targetWords ?? [],
          iceBreaker: data.iceBreaker ?? "What do you think about this topic?",
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error("Topic insight error:", message);
        if (!cancelled) {
          setTopicInsightError(message);
          setTopicInsight({
            summary: "",
            targetWords: [],
            iceBreaker: "What is your first impression of this topic?",
          });
        }
      } finally {
        if (!cancelled) {
          setIsTopicInsightLoading(false);
        }
      }
    };

    void generateTopicInsight();

    return () => {
      cancelled = true;
    };
  }, [selectedTopic, todayArticle, selectedLanguage]);

  useEffect(() => {
    if (!conversationStarted || !selectedTopic || !topicInsight || hasStartedTopicRef.current) return;

    hasStartedTopicRef.current = true;
    setMessages((prev) => [...prev, { id: crypto.randomUUID(), role: "assistant", text: topicInsight.iceBreaker }]);
    speakAssistantText(topicInsight.iceBreaker);
  }, [conversationStarted, selectedTopic, topicInsight]);

  const releaseMicrophone = () => {
    if (!mediaStreamRef.current) return;
    mediaStreamRef.current.getTracks().forEach((track) => track.stop());
    mediaStreamRef.current = null;
  };

  useEffect(() => {
    const browserWindow = window as Window & {
      webkitSpeechRecognition?: new () => any;
      SpeechRecognition?: new () => any;
    };

    const SpeechRecognitionClass =
      browserWindow.SpeechRecognition ?? browserWindow.webkitSpeechRecognition;

    if (!SpeechRecognitionClass) {
      console.warn("This browser does not support SpeechRecognition.");
      return;
    }

    const recognition = new SpeechRecognitionClass();
    // Realtime性を上げるため、途中結果を常に受け取り続ける設定にする
    recognition.lang = selectedLanguage === "ja" ? "ja-JP" : "en-US";
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event: any) => {
      if (isAISpeakingRef.current || isAISpeaking) {
        return;
      }

      let latestInterim = "";

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const transcript = result?.[0]?.transcript?.trim();
        if (!transcript) continue;

        if (result.isFinal) {
          if (lastFinalTranscriptRef.current === transcript) {
            continue;
          }
          lastFinalTranscriptRef.current = transcript;
          console.log("[SpeechRecognition] final transcript:", transcript);
          setMessages((prev) => [...prev, { id: crypto.randomUUID(), role: "user", text: transcript }]);
          setInterimTranscript("");
          setLiveTranscript("");
          void requestAssistantReply(transcript);
        } else {
          latestInterim = transcript;
        }
      }

      setInterimTranscript(latestInterim);
      setLiveTranscript(latestInterim);
    };

    recognition.onerror = (event: any) => {
      if (event.error === "aborted" && isAISpeakingRef.current) {
        return;
      }
      console.error("Speech recognition error:", event.error);
      setIsListening(false);
      setIsAiReplying(false);
      setInterimTranscript("");
      setLiveTranscript("");
      setAudioDetected(false);
      releaseMicrophone();
      alert("音声認識に失敗しました。マイク設定を確認してください。");
    };

    recognition.onstart = () => {
      console.log("[SpeechRecognition] onstart");
      setIsListening(true);
    };

    recognition.onaudiostart = () => {
      console.log("[SpeechRecognition] onaudiostart");
      setAudioDetected(true);
    };

    recognition.onsoundstart = () => {
      console.log("[SpeechRecognition] onsoundstart");
      setAudioDetected(true);
    };

    recognition.onspeechend = () => {
      // 無音区間に入ったタイミングを取得してデバッグしやすくする
      console.log("[SpeechRecognition] onspeechend");
    };

    recognition.onend = () => {
      if (isAISpeakingRef.current || isUserStoppingRef.current) {
        return;
      }
      setIsListening(false);
      setInterimTranscript("");
      setLiveTranscript("");
      setAudioDetected(false);
      releaseMicrophone();
    };

    recognitionRef.current = recognition;

    return () => {
      clearPendingTimeouts();
      recognition.stop();
      releaseMicrophone();
    };
  }, [selectedLanguage]);

  const stopRecognition = () => {
    if (!recognitionRef.current) return;
    recognitionRef.current.stop();
    setIsListening(false);
    setInterimTranscript("");
    setLiveTranscript("");
    setAudioDetected(false);
    releaseMicrophone();
  };

  const forceGlobalStop = () => {
    setIsUserStopping(true);
    isUserStoppingRef.current = true;
    clearPendingTimeouts();

    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }

    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }

    setIsAISpeaking(false);
    shouldResumeListeningRef.current = false;
    shouldAutoResumeAfterSpeechRef.current = false;
    setIsListening(false);
    setInterimTranscript("");
    setLiveTranscript("");
    setAudioDetected(false);
    releaseMicrophone();
  };

  const openConversation = (topic: Topic) => {
    clearPendingTimeouts();
    stopRecognition();
    setIsAiReplying(false);
    setInterimTranscript("");
    setLiveTranscript("");
    setAudioDetected(false);
    lastFinalTranscriptRef.current = "";
    hasStartedTopicRef.current = false;
    setConversationStarted(false);
    setMessages([]);
    setTopicInsight(null);
    setTopicInsightError(null);
    setSelectedTopic(topic);
  };

  const backToHome = () => {
    clearPendingTimeouts();
    stopRecognition();
    setIsAiReplying(false);
    setInterimTranscript("");
    setLiveTranscript("");
    setAudioDetected(false);
    lastFinalTranscriptRef.current = "";
    hasStartedTopicRef.current = false;
    setConversationStarted(false);
    setMessages([]);
    setTopicInsight(null);
    setTopicInsightError(null);
    setSelectedTopic(null);
  };

  const addMessage = (role: Message["role"], text: string) => {
    setMessages((prev) => [...prev, { id: crypto.randomUUID(), role, text }]);
  };

  const pickVoiceByLanguage = (language: Language) => {
    if (!("speechSynthesis" in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) return null;

    if (language === "ja") {
      const jaVoices = voices.filter((voice) => voice.lang.toLowerCase().startsWith("ja"));
      const jaPriorityKeywords = ["kyoko", "otoya", "google", "japanese", "haruka", "sayaka"];
      const prioritizedJaVoice = jaVoices.find((voice) =>
        jaPriorityKeywords.some((keyword) => voice.name.toLowerCase().includes(keyword)),
      );

      return (
        prioritizedJaVoice ??
        voices.find((voice) => voice.lang.toLowerCase().startsWith("ja-jp")) ??
        voices.find((voice) => voice.lang.toLowerCase().startsWith("ja-")) ??
        null
      );
    }

    const prioritizedKeywords = ["google", "english", "samantha"];
    const enUsVoices = voices.filter((voice) => voice.lang.toLowerCase().startsWith("en-us"));

    const prioritizedVoice = enUsVoices.find((voice) =>
      prioritizedKeywords.some((keyword) => voice.name.toLowerCase().includes(keyword)),
    );

    return (
      prioritizedVoice ??
      voices.find((voice) => voice.name === "Google US English") ??
      enUsVoices[0] ??
      voices.find((voice) => voice.lang.toLowerCase().startsWith("en-")) ??
      null
    );
  };

  const playStartBeep = () => {
    try {
      const AudioContextClass = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return;

      const context = new AudioContextClass();
      const oscillator = context.createOscillator();
      const gain = context.createGain();

      oscillator.type = "sine";
      oscillator.frequency.value = 1200;
      gain.gain.value = 0.06;

      oscillator.connect(gain);
      gain.connect(context.destination);

      const now = context.currentTime;
      oscillator.start(now);
      oscillator.stop(now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

      oscillator.onended = () => {
        void context.close();
      };
    } catch (error) {
      console.warn("Failed to play start beep:", error);
    }
  };

  const startRecognition = async () => {
    const recognition = recognitionRef.current;
    if (!recognition) {
      alert("このブラウザはWeb Speech APIに対応していません。");
      return;
    }

    setIsUserStopping(false);
    isUserStoppingRef.current = false;

    if (isListening) {
      return;
    }

    try {
      recognition.lang = selectedLanguage === "ja" ? "ja-JP" : "en-US";
      recognition.stop();
      releaseMicrophone();

      if (!navigator.mediaDevices?.getUserMedia) {
        alert("このブラウザはマイク権限取得に対応していません。");
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      playStartBeep();
      try {
        recognition.start();
      } catch (startError) {
        console.error("Failed to start recognition (possibly already running):", startError);
      }
    } catch (error) {
      console.error("Failed to initialize/start recognition:", error);
      alert("録音を開始できませんでした。もう一度お試しください。");
      setIsListening(false);
      releaseMicrophone();
    }
  };

  const speakAssistantText = (text: string) => {
    if (!("speechSynthesis" in window) || !text) return;

    shouldResumeListeningRef.current = isListening;
    shouldAutoResumeAfterSpeechRef.current = isListening;
    stopRecognition();

    window.speechSynthesis.cancel();
    setIsAISpeaking(true);
    const chunks =
      selectedLanguage === "ja"
        ? text.split(/(?<=[。！？])/).map((chunk) => chunk.trim()).filter(Boolean)
        : text.split(/(?<=[.!?])/).map((chunk) => chunk.trim()).filter(Boolean);
    const speechChunks = chunks.length > 0 ? chunks : [text];
    let remaining = speechChunks.length;

    const handleSpeechCompleted = () => {
      remaining -= 1;
      if (remaining > 0) return;

      setIsAISpeaking(false);
      if (!shouldAutoResumeAfterSpeechRef.current || isUserStoppingRef.current || isAISpeakingRef.current) return;

      const resumeTimer = window.setTimeout(() => {
        shouldResumeListeningRef.current = false;
        shouldAutoResumeAfterSpeechRef.current = false;
        void startRecognition();
      }, 2000);

      timeoutIdsRef.current.push(resumeTimer);
    };

    speechChunks.forEach((chunk) => {
      const utterance = new SpeechSynthesisUtterance(chunk);
      utterance.lang = selectedLanguage === "ja" ? "ja-JP" : "en-US";
      utterance.voice = pickVoiceByLanguage(selectedLanguage);
      utterance.pitch = 1.0;
      utterance.rate = selectedLanguage === "ja" ? 0.9 : 0.95;
      utterance.volume = 1.0;
      utterance.onend = handleSpeechCompleted;
      utterance.onerror = () => {
        handleSpeechCompleted();
        shouldResumeListeningRef.current = false;
        shouldAutoResumeAfterSpeechRef.current = false;
      };
      window.speechSynthesis.speak(utterance);
    });
  };

  const requestAssistantReply = async (
    userTranscript: string,
    options?: { starter?: boolean; topic?: Topic },
  ) => {
    const pendingMessageId = crypto.randomUUID();
    setIsAiReplying(true);
    setMessages((prev) => [...prev, { id: pendingMessageId, role: "assistant", text: "AI is thinking...", pending: true }]);

    try {
      console.log("[ChatAPI] sending request");
      const messagesForApi: Message[] = [...messagesRef.current];
      if (userTranscript.trim()) {
        messagesForApi.push({ id: "latest-user", role: "user", text: userTranscript });
      }

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          topic: options?.topic?.title ?? selectedTopic?.title ?? null,
          starter: options?.starter ?? false,
          language: selectedLanguage,
          messages: messagesForApi
            .filter((message) => !message.pending)
            .map((message) => ({
              role: message.role,
              content: message.text,
            })),
        }),
      });

      if (!response.ok) {
        const errorBody = await response.text();
        throw new Error(`Failed to fetch assistant response: ${response.status} ${errorBody}`);
      }

      const data = (await response.json()) as { reply?: string };
      if (data.reply) {
        setMessages((prev) =>
          prev.map((message) =>
            message.id === pendingMessageId
              ? { ...message, text: data.reply as string, pending: false }
              : message,
          ),
        );
        speakAssistantText(data.reply);
      } else {
        setMessages((prev) =>
          prev.map((message) =>
            message.id === pendingMessageId
              ? { ...message, text: "Sorry, I could not generate a response.", pending: false }
              : message,
          ),
        );
      }
    } catch (error) {
      console.error("Assistant API error:", error);
      const message = error instanceof Error ? error.message : String(error);
      alert(`AI応答の取得に失敗しました。\n${message}`);
      setMessages((prev) =>
        prev.map((item) =>
          item.id === pendingMessageId
            ? { ...item, text: "Sorry, there was an API error. Please try again.", pending: false }
            : item,
        ),
      );
    } finally {
      setIsAiReplying(false);
    }
  };

  const handleMicClick = async () => {
    if (!selectedTopic) return;
    if (!conversationStarted) return;

    const recognition = recognitionRef.current;
    if (!recognition) {
      alert("このブラウザはWeb Speech APIに対応していません。");
      return;
    }

    if (isListening) {
      forceGlobalStop();
      return;
    }

    clearPendingTimeouts();
    setIsAiReplying(false);
    await startRecognition();
  };

  const handleStartConversation = () => {
    if (!selectedTopic) return;
    setConversationStarted(true);
  };

  const isControlLocked = isAiReplying || isAISpeaking;
  const statusText = isListening
    ? selectedLanguage === "ja"
      ? "Listening...（話してください）"
      : "Listening... (Please Speak)"
    : isAiReplying
      ? selectedLanguage === "ja"
        ? "Thinking..."
        : "Thinking..."
      : isAISpeaking
        ? selectedLanguage === "ja"
          ? "AI Speaking..."
          : "AI Speaking..."
        : selectedLanguage === "ja"
          ? "Ready"
          : "Ready";

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-10 text-white md:px-6">
      <section className="w-full max-w-3xl rounded-[2rem] border border-slate-700/80 bg-slate-900/90 p-4 shadow-2xl shadow-slate-950/70 backdrop-blur md:p-8">
        {selectedTopic === null ? (
          <div className="rounded-3xl border border-slate-700 bg-slate-800/70 p-6 md:p-8">
            <p className="mb-5 text-sm font-semibold tracking-[0.16em] text-slate-300">TOPIC MENU</p>

            <div className="rounded-3xl bg-slate-700/35 p-6 md:p-8">
              <div className="mb-8 flex flex-col items-center text-center">
                <div className="mb-5 flex h-18 w-18 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-cyan-400 shadow-lg shadow-cyan-500/30">
                  <Clock3 className="h-8 w-8" />
                </div>
                <p className="text-4xl font-bold tracking-tight">{greeting}</p>
                <p className="mt-2 text-base text-slate-300">{topics.length} topics for you today</p>
              </div>

              <div className="mb-6 flex justify-center">
                <div className="rounded-full border border-slate-600 bg-slate-900/80 p-1">
                  <button
                    onClick={() => setSelectedLanguage("en")}
                    className={`rounded-full px-4 py-1 text-sm font-semibold transition ${
                      selectedLanguage === "en" ? "bg-cyan-500 text-slate-950" : "text-slate-300 hover:bg-slate-700"
                    }`}
                  >
                    English
                  </button>
                  <button
                    onClick={() => setSelectedLanguage("ja")}
                    className={`rounded-full px-4 py-1 text-sm font-semibold transition ${
                      selectedLanguage === "ja" ? "bg-cyan-500 text-slate-950" : "text-slate-300 hover:bg-slate-700"
                    }`}
                  >
                    日本語
                  </button>
                </div>
              </div>

              <div className="mb-6 rounded-2xl border border-slate-600/50 bg-slate-900/70 px-4 py-3">
                <p className="text-xs font-bold tracking-[0.2em] text-cyan-300">TODAY&apos;S ARTICLE</p>
                <p className="mt-2 text-sm font-semibold text-slate-100">
                  {todayArticle?.title ?? uiText.preparingTopic}
                </p>
              </div>

              <div className="space-y-4">
                {topics.map((topic) => (
                  <button
                    key={topic.id}
                    onClick={() => openConversation(topic)}
                    className="w-full rounded-2xl border border-slate-600/50 bg-slate-900/80 px-6 py-5 text-left transition duration-200 hover:-translate-y-0.5 hover:border-slate-400/80 hover:bg-slate-800"
                  >
                    <p className={`text-xs font-bold tracking-[0.2em] ${categoryStyle[topic.category]}`}>
                      {topic.category}
                    </p>
                    <p className="mt-2 text-2xl font-bold leading-tight">{topic.title}</p>
                    <p className="mt-2 text-sm text-slate-400">{topic.description}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-3xl border border-slate-700 bg-slate-800/70 p-6 md:p-8">
            <div className="mb-6 flex items-center justify-between">
              <button
                onClick={backToHome}
                className="inline-flex items-center gap-2 rounded-full border border-slate-600 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:bg-slate-700/70"
              >
                <ArrowLeft className="h-4 w-4" />
                ホームに戻る
              </button>
              <span className={`text-xs font-bold tracking-widest ${categoryStyle[selectedTopic.category]}`}>
                {selectedTopic.category}
              </span>
            </div>

            <div className="rounded-3xl bg-slate-700/35 p-6 md:p-8">
              <p className="text-center text-xs font-bold tracking-[0.2em] text-slate-400">
                {selectedTopic.category}
              </p>
              <p className="mt-2 text-center text-2xl font-bold">{selectedTopic.title}</p>
              <div className="mt-4 rounded-2xl border border-slate-600/50 bg-slate-900/70 px-4 py-3">
                <p className="text-xs font-bold tracking-[0.2em] text-cyan-300">SOURCE</p>
                {todayArticle ? (
                  <a
                    href={todayArticle.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-block text-sm font-semibold text-cyan-200 underline underline-offset-4"
                  >
                    {todayArticle.title}
                  </a>
                ) : (
                  <p className="mt-1 text-sm text-slate-300">{uiText.loadingSource}</p>
                )}
                <p className="mt-3 text-xs font-bold tracking-[0.2em] text-cyan-300">TARGET WORDS</p>
                {conversationStarted && isTopicInsightLoading ? (
                  <p className="mt-1 text-sm text-slate-300">{uiText.generatingWords}</p>
                ) : topicInsightError ? (
                  <p className="mt-1 text-sm text-rose-300">{uiText.failedWords}</p>
                ) : topicInsight?.targetWords?.length ? (
                  <div className="mt-2 space-y-1">
                    {topicInsight.targetWords.map((item) => (
                      <p key={item.word} className="text-sm text-slate-100">
                        <span className="font-bold text-cyan-200">{item.word}</span>: {item.meaning}
                      </p>
                    ))}
                  </div>
                ) : (
                  <p className="mt-1 text-sm text-slate-300">{uiText.noWords}</p>
                )}
                <p className="mt-3 text-xs font-bold tracking-[0.2em] text-cyan-300">SUMMARY</p>
                <p className="mt-1 text-sm text-slate-100 whitespace-pre-line">
                  {conversationStarted && isTopicInsightLoading
                    ? uiText.generatingSummary
                    : topicInsightError
                      ? uiText.failedSummary
                      : topicInsight?.summary || uiText.noSummary}
                </p>
              </div>

              <div className="mt-8 min-h-56 space-y-4">
                {!conversationStarted ? (
                  <div className="flex min-h-56 items-center justify-center rounded-2xl border border-dashed border-slate-600/70 bg-slate-900/40 px-6 py-8 text-center">
                    <button
                      onClick={handleStartConversation}
                      className="rounded-2xl bg-cyan-500 px-8 py-4 text-lg font-bold text-slate-950 transition hover:bg-cyan-400"
                    >
                      {uiText.startConversation}
                    </button>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex min-h-56 items-center justify-center rounded-2xl border border-dashed border-slate-600/70 bg-slate-900/40 px-6 py-8 text-center">
                    <p className="text-base text-slate-300">
                      {isTopicInsightLoading ? "Generating..." : uiText.pressMic}
                    </p>
                  </div>
                ) : (
                  <>
                    {messages.map((message) => (
                      <div
                        key={message.id}
                        className={`max-w-[90%] rounded-2xl px-4 py-3 text-base font-semibold leading-relaxed ${
                          message.role === "user"
                            ? "ml-auto bg-blue-600 text-slate-100"
                            : "bg-slate-900/90 text-slate-100"
                        }`}
                      >
                        {message.text}
                      </div>
                    ))}
                    {liveTranscript && (
                      <div className="ml-auto max-w-[90%] rounded-2xl border border-blue-300/30 bg-blue-500/30 px-4 py-3 text-base font-semibold leading-relaxed text-slate-100">
                        {liveTranscript}
                      </div>
                    )}
                  </>
                )}
              </div>
              <div ref={messageEndRef} />

              <div className="mt-8 border-t border-slate-500/30 pt-6">
                <div className="mb-5 text-center">
                  <p className="text-sm font-semibold tracking-wide text-slate-200">{statusText}</p>
                  {isListening && (
                    <div className="mt-3 flex items-end justify-center gap-1">
                      <span className="h-2 w-1 rounded-full bg-cyan-300 animate-pulse" />
                      <span className="h-4 w-1 rounded-full bg-cyan-300 animate-pulse [animation-delay:120ms]" />
                      <span className="h-6 w-1 rounded-full bg-cyan-300 animate-pulse [animation-delay:240ms]" />
                      <span className="h-4 w-1 rounded-full bg-cyan-300 animate-pulse [animation-delay:360ms]" />
                      <span className="h-2 w-1 rounded-full bg-cyan-300 animate-pulse [animation-delay:480ms]" />
                    </div>
                  )}
                </div>
                <div className="mx-auto flex max-w-xs items-center justify-center">
                  {conversationStarted ? (
                    <button
                      onClick={handleMicClick}
                      disabled={isControlLocked}
                      className={`relative flex h-20 w-20 items-center justify-center rounded-full text-white shadow-xl transition disabled:cursor-not-allowed disabled:opacity-50 ${
                        isControlLocked
                          ? "bg-slate-600 shadow-slate-700/50"
                          : isListening
                          ? "bg-red-500 shadow-red-500/50"
                          : "bg-indigo-600 shadow-indigo-500/40 hover:scale-105 hover:bg-indigo-500"
                      }`}
                    >
                      {isListening && (
                        <>
                          <span className="absolute -inset-2 rounded-full border border-red-300/60 animate-ping" />
                          <span className="absolute -inset-4 rounded-full border border-red-400/40 animate-pulse" />
                        </>
                      )}
                      {isListening ? (
                        <Square className="relative z-10 h-8 w-8" />
                      ) : (
                        <Mic className="relative z-10 h-9 w-9" />
                      )}
                    </button>
                  ) : (
                    <div className="text-sm text-slate-400">{uiText.pressStart}</div>
                  )}
                </div>
                <p className="mt-4 text-center text-xs text-cyan-300">
                  {interimTranscript || (isListening ? "..." : "")}
                </p>
                <p className="mt-2 text-center text-xs text-emerald-300">
                  {audioDetected ? "音を検知中" : ""}
                </p>
                <p className="mt-4 text-center text-sm font-medium text-slate-300">{uiText.tapMic}</p>
              </div>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}