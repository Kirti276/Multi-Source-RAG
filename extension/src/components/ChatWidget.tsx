import React, { useState, useRef, useEffect } from 'react';
import type { Message, SourceType } from '../types';
import { Header } from './Header';
import { ChatMessage } from './ChatMessage';
import { ChatInput } from './ChatInput';
import { MessageSquare, RefreshCw } from 'lucide-react';

interface ChatWidgetProps {
  messages: Message[];
  isLoading: boolean;
  isConnected: boolean | null;
  url: string;
  title: string;
  sourceType: SourceType;
  error: string | null;
  sendMessage: (text: string) => Promise<void>;
  clearChat: () => void;
  retryConnection: () => void;
}

export const ChatWidget: React.FC<ChatWidgetProps> = ({
  messages,
  isLoading,
  isConnected,
  sourceType,
  error,
  sendMessage,
  clearChat,
  retryConnection,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  
  // Custom resize state
  const [width, setWidth] = useState(360);
  const [height, setHeight] = useState(500);
  const [isResizing, setIsResizing] = useState(false);
  const [resizeDir, setResizeDir] = useState<'w' | 'n' | 'nw' | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);

  // Auto scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  // Resize move handler
  useEffect(() => {
    if (!isResizing || !resizeDir) return;

    const handleMouseMove = (e: MouseEvent) => {
      // Calculate sizes relative to viewport width/height since we are bottom-right fixed
      const newWidth = window.innerWidth - e.clientX - 24; // 24px padding from right
      const newHeight = window.innerHeight - e.clientY - 24; // 24px padding from bottom

      if (resizeDir === 'w' || resizeDir === 'nw') {
        if (newWidth >= 320 && newWidth <= 600) {
          setWidth(newWidth);
        }
      }
      if (resizeDir === 'n' || resizeDir === 'nw') {
        if (newHeight >= 400 && newHeight <= 800) {
          setHeight(newHeight);
        }
      }
    };

    const handleMouseUp = () => {
      setIsResizing(false);
      setResizeDir(null);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing, resizeDir]);

  const startResize = (e: React.MouseEvent, direction: 'w' | 'n' | 'nw') => {
    e.preventDefault();
    setIsResizing(true);
    setResizeDir(direction);
  };

  const getExamplePrompts = () => {
    switch (sourceType) {
      case 'youtube':
        return ['What is this video about?', 'Summarize this video', 'List the key topics mentioned'];
      case 'pdf':
        return ['Summarize this PDF', 'What are the main findings?', 'Explain this document'];
      default:
        return ['Summarize this page', 'What are the key points?', 'Explain this website'];
    }
  };

  if (!isVisible) return null;

  return (
    <div className="fixed bottom-6 right-6 font-sans antialiased text-gray-800 z-[999999]">
      {/* Floating Action Button when closed */}
      {!isOpen ? (
        <button
          onClick={() => setIsOpen(true)}
          className="flex items-center justify-center w-14 h-14 bg-blue-600 hover:bg-blue-700 text-white rounded-full shadow-lg transition-transform hover:scale-105 active:scale-95 focus:outline-none"
          title="Open BrowserGPT"
        >
          <MessageSquare className="w-6 h-6" />
        </button>
      ) : (
        /* Chat Panel */
        <div
          style={{ width: `${width}px`, height: `${height}px` }}
          className="relative flex flex-col bg-white border border-gray-150 rounded-2xl shadow-2xl transition-all"
        >
          {/* Resize Handles */}
          {/* Top handle */}
          <div
            className="absolute top-0 left-2 right-2 h-1 cursor-n-resize hover:bg-blue-300/40 transition-colors z-20"
            onMouseDown={(e) => startResize(e, 'n')}
          />
          {/* Left handle */}
          <div
            className="absolute top-2 bottom-2 left-0 w-1 cursor-w-resize hover:bg-blue-300/40 transition-colors z-20"
            onMouseDown={(e) => startResize(e, 'w')}
          />
          {/* Top-left handle corner */}
          <div
            className="absolute top-0 left-0 w-3.5 h-3.5 cursor-nw-resize hover:bg-blue-400/60 rounded-tl-xl transition-colors z-30"
            onMouseDown={(e) => startResize(e, 'nw')}
          />

          {/* Header */}
          <Header
            sourceType={sourceType}
            isConnected={isConnected}
            onMinimize={() => setIsOpen(false)}
            onClose={() => setIsVisible(false)}
            onClear={clearChat}
            onRetryConnection={retryConnection}
          />

          {/* Connection Error Banner */}
          {isConnected === false && (
            <div className="flex items-center justify-between px-3 py-1.5 bg-red-50 text-red-700 text-3xs border-b border-red-100">
              <span className="font-medium select-none truncate">Backend server offline (port 8000)</span>
              <button
                onClick={retryConnection}
                className="flex items-center hover:underline focus:outline-none"
              >
                <RefreshCw className="w-2.5 h-2.5 mr-1" /> Retry
              </button>
            </div>
          )}

          {/* Messages Area */}
          <div
            ref={messagesContainerRef}
            className="flex-1 overflow-y-auto px-4 py-4 bg-gray-50/50"
          >
            {messages.length === 0 ? (
              /* Welcome Screen */
              <div className="flex flex-col items-center justify-center h-full text-center px-4 py-6">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 flex items-center justify-center mb-3 text-blue-600">
                  <MessageSquare className="w-6 h-6" />
                </div>
                <h2 className="font-semibold text-gray-900 text-sm mb-1">Chat with this page</h2>
                <p className="text-gray-500 text-3xs leading-relaxed max-w-xs mb-4">
                  Ask questions, summarize contents, or extract key terms using Retrieval Augmented Generation.
                </p>
                
                <div className="w-full space-y-2 max-w-xs">
                  {getExamplePrompts().map((promptText, i) => (
                    <button
                      key={i}
                      onClick={() => sendMessage(promptText)}
                      disabled={!isConnected || isLoading}
                      className="w-full text-left px-3 py-2 bg-white hover:bg-blue-50/50 border border-gray-150 rounded-xl text-3xs text-gray-700 hover:text-blue-700 hover:border-blue-200 transition-colors font-medium focus:outline-none select-none disabled:opacity-50 disabled:hover:bg-white disabled:hover:text-gray-700 disabled:hover:border-gray-150"
                    >
                      {promptText}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              /* Message List */
              messages.map((msg) => (
                <ChatMessage key={msg.id} message={msg} sourceType={sourceType} />
              ))
            )}

            {/* Error Message */}
            {error && (
              <div className="p-3 mb-4 rounded-xl bg-red-50 text-red-800 text-xs border border-red-100 flex flex-col items-start gap-1">
                <p className="font-medium">{error}</p>
                <button
                  onClick={retryConnection}
                  className="text-red-700 font-bold hover:underline text-2xs mt-1"
                >
                  Retry Connection
                </button>
              </div>
            )}

            {/* Loading Indicator */}
            {isLoading && (
              <div className="flex items-start mb-4">
                <div className="bg-gray-100 border border-gray-150 rounded-2xl rounded-bl-none px-4 py-3 shadow-xs">
                  <div className="flex items-center space-x-1.5 py-1">
                    <span className="w-1.5 h-1.5 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-1.5 h-1.5 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-1.5 h-1.5 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Panel */}
          <ChatInput onSend={sendMessage} isLoading={isLoading} isConnected={isConnected} />
        </div>
      )}
    </div>
  );
};
