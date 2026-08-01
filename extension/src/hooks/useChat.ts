import { useState, useEffect, useCallback } from 'react';
import { Readability } from '@mozilla/readability';
import type { Message, SourceType } from '../types';
import * as api from '../services/api';

export function useChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isConnected, setIsConnected] = useState<boolean | null>(null);
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [sourceType, setSourceType] = useState<SourceType>('unknown');
  const [error, setError] = useState<string | null>(null);

  // Determine source type from URL
  const detectSourceType = (currentUrl: string): SourceType => {
    if (!currentUrl) return 'unknown';
    if (currentUrl.includes('youtube.com/watch') || currentUrl.includes('youtu.be/')) {
      return 'youtube';
    }
    if (currentUrl.toLowerCase().split('?')[0].endsWith('.pdf')) {
      return 'pdf';
    }
    return 'website';
  };

  // Perform backend health check
  const checkConnection = useCallback(async () => {
    try {
      const health = await api.healthCheck();
      setIsConnected(health.status === 'ok');
      setError(null);
    } catch (err) {
      setIsConnected(false);
      setError('Backend is offline. Please make sure the FastAPI server is running on port 8000.');
    }
  }, []);

  // Event-driven backend health checker
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkConnection();
        interval = setInterval(checkConnection, 30000); // 30s gentle poll only while looking at the tab
      } else {
        clearInterval(interval); // Suspend 100% of network IO while tab is hidden
      }
    };

    // Initialize triggers
    handleVisibility();
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', checkConnection);
    window.addEventListener('online', checkConnection);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', checkConnection);
      window.removeEventListener('online', checkConnection);
    };
  }, [checkConnection]);

  // Capture page details dynamically across SPA navigations
  useEffect(() => {
    const updateDetails = () => {
      const currentUrl = window.location.href;
      setUrl(currentUrl);
      setTitle(document.title);

      const newSource = detectSourceType(currentUrl);
      setSourceType(() => {
        // Optionally clear chat if source changes between sites, though maintaining 
        // chat context across SPA tabs natively relies on backend statelessness right now.
        return newSource;
      });
    };

    updateDetails();

    // 1. Listen to popstate (back/forward keys)
    window.addEventListener('popstate', updateDetails);

    // 2. Monkey-patch pushState (standard SPA routing)
    const originalPushState = window.history.pushState;
    window.history.pushState = function (...args) {
      const result = originalPushState.apply(this, args);
      updateDetails();
      return result;
    };

    // 3. Monkey-patch replaceState (standard SPA rerouting)
    const originalReplaceState = window.history.replaceState;
    window.history.replaceState = function (...args) {
      const result = originalReplaceState.apply(this, args);
      updateDetails();
      return result;
    };

    // 4. Observe title changes via MutationObserver for async document headers
    let titleObserver: MutationObserver | null = null;
    const titleNode = document.querySelector('title');
    if (titleNode) {
      titleObserver = new MutationObserver(() => {
        setTitle(document.title);
      });
      titleObserver.observe(titleNode, { childList: true });
    }

    return () => {
      // Cleanup interceptors on unmount
      window.removeEventListener('popstate', updateDetails);
      window.history.pushState = originalPushState;
      window.history.replaceState = originalReplaceState;

      if (titleObserver) {
        titleObserver.disconnect();
      }
    };
  }, []);

  // Extract page content based on source type
  const getPageContent = (): string => {
    const currentUrl = window.location.href;
    const detected = detectSourceType(currentUrl);

    if (detected === 'youtube' || detected === 'pdf') {
      // Send the URL itself; the backend will extract the transcript or download/parse the PDF
      return currentUrl;
    }

    // Otherwise, it's a website. Use Readability to extract meaningful article content.
    try {
      // Clone document to prevent modifying live DOM tree elements accidentally via Readability internal mutators
      const documentClone = document.cloneNode(true) as Document;
      const reader = new Readability(documentClone);
      const article = reader.parse();

      // If Readability succeeds and finds text, return it.
      if (article && article.textContent && article.textContent.trim().length > 0) {
        return article.textContent;
      }
    } catch (e) {
      console.warn("Readability parsing failed, falling back to basic extraction.", e);
    }

    // Organic fallback if parser collapses or returns empty structural components
    return document.body.innerText || '';
  };

  const sendMessage = async (text: string) => {
    if (!text.trim()) return;

    // Create user message
    const userMessage: Message = {
      id: crypto.randomUUID(),
      sender: 'user',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMessage]);
    setIsLoading(true);
    setError(null);

    try {
      const content = getPageContent();
      if (!content.trim()) {
        throw new Error('Unable to extract content from this page.');
      }

      const response = await api.chat(content, text);

      const aiMessage: Message = {
        id: crypto.randomUUID(),
        sender: 'ai',
        text: response.answer,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        sources: response.sources,
      };

      setMessages((prev) => [...prev, aiMessage]);
    } catch (err: any) {
      setError(err.message || 'An error occurred while getting response.');
    } finally {
      setIsLoading(false);
    }
  };

  const clearChat = () => {
    setMessages([]);
    setError(null);
  };

  return {
    messages,
    isLoading,
    isConnected,
    url,
    title,
    sourceType,
    error,
    sendMessage,
    clearChat,
    retryConnection: checkConnection,
  };
}
