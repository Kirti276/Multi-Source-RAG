import React, { useState, useRef, useEffect } from 'react';
import { Send } from 'lucide-react';

interface ChatInputProps {
  onSend: (text: string) => void;
  isLoading: boolean;
  isConnected: boolean | null;
}

export const ChatInput: React.FC<ChatInputProps> = ({ onSend, isLoading, isConnected }) => {
  const [text, setText] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const MAX_CHARS = 1000;

  // Auto-resize the textarea height based on content
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = `${Math.min(textarea.scrollHeight, 120)}px`;
    }
  }, [text]);

  const handleSend = () => {
    if (text.trim() && !isLoading && isConnected) {
      onSend(text.trim());
      setText('');
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const isDisabled = isLoading || !isConnected || !text.trim();

  return (
    <div className="p-3 bg-white border-t border-gray-100 rounded-b-2xl">
      <div className="relative flex items-end border border-gray-200 focus-within:border-blue-400 rounded-xl px-3 py-2 bg-gray-50 transition-colors">
        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, MAX_CHARS))}
          onKeyDown={handleKeyDown}
          placeholder={
            !isConnected
              ? 'Connect backend to start chat...'
              : 'Ask a question about this page...'
          }
          disabled={isLoading || !isConnected}
          rows={1}
          className="flex-1 resize-none bg-transparent outline-none text-xs text-gray-800 placeholder-gray-400 max-h-32 py-1 leading-normal focus:ring-0"
        />
        
        <div className="flex items-center space-x-2 pl-2">
          <button
            onClick={handleSend}
            disabled={isDisabled}
            className={`flex items-center justify-center w-8 h-8 rounded-lg transition-all focus:outline-none ${
              isDisabled
                ? 'bg-gray-150 text-gray-400 cursor-not-allowed'
                : 'bg-blue-600 text-white hover:bg-blue-700 hover:shadow-md active:scale-95'
            }`}
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
      
      <div className="flex justify-between items-center mt-1.5 px-1">
        <span className="text-[10px] text-gray-400 font-medium select-none">
          {!isConnected ? 'Offline' : isLoading ? 'AI is thinking...' : 'Ready'}
        </span>
        <span className="text-[10px] text-gray-400 font-medium select-none">
          {text.length}/{MAX_CHARS}
        </span>
      </div>
    </div>
  );
};
