import React from 'react';
import type { Message, SourceType } from '../types';
import { FileText, Globe, Video, Info } from 'lucide-react';

interface ChatMessageProps {
  message: Message;
  sourceType: SourceType;
}

export const ChatMessage: React.FC<ChatMessageProps> = ({ message, sourceType }) => {
  const isUser = message.sender === 'user';

  // Helper function to render simple inline code formatting
  const renderInlineCode = (text: string): React.ReactNode[] => {
    const parts = text.split(/(`[^`]+`)/g);
    return parts.map((part, index) => {
      if (part.startsWith('`') && part.endsWith('`')) {
        return (
          <code key={index} className="px-1 py-0.5 bg-gray-100 rounded text-red-600 font-mono text-2xs font-medium">
            {part.slice(1, -1)}
          </code>
        );
      }
      return part;
    });
  };

  // Custom parser to handle code blocks, paragraphs, and list items
  const renderMessageText = (text: string): React.ReactNode => {
    if (!text) return null;

    const parts = text.split(/(```[\s\S]*?```)/g);
    return (
      <div className="markdown-body">
        {parts.map((part, index) => {
          if (part.startsWith('```') && part.endsWith('```')) {
            const lines = part.slice(3, -3).trim().split('\n');
            let language = 'code';
            let code = part.slice(3, -3).trim();
            if (lines[0] && !lines[0].includes(' ') && lines[0].length < 15) {
              language = lines[0];
              code = lines.slice(1).join('\n');
            }
            return (
              <pre key={index} className="overflow-x-auto my-2 p-2 bg-gray-50 border border-gray-150 rounded-lg font-mono text-2xs text-gray-800">
                <div className="flex justify-between text-3xs text-gray-400 mb-1 select-none font-sans uppercase">
                  <span>{language}</span>
                </div>
                <code>{code}</code>
              </pre>
            );
          }

          // Split by newline and render list items and paragraphs
          const lines = part.split('\n');
          const elements: React.ReactNode[] = [];
          let currentList: React.ReactNode[] = [];

          lines.forEach((line, lineIdx) => {
            const trimmed = line.trim();
            if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
              const itemText = trimmed.substring(2);
              currentList.push(<li key={`li-${lineIdx}`}>{renderInlineCode(itemText)}</li>);
            } else {
              if (currentList.length > 0) {
                elements.push(
                  <ul key={`ul-${lineIdx}`} className="list-disc pl-4 mb-2 text-xs text-gray-800">
                    {...currentList}
                  </ul>
                );
                currentList = [];
              }
              if (trimmed) {
                elements.push(
                  <p key={`p-${lineIdx}`} className="mb-1.5 text-xs leading-relaxed text-gray-800">
                    {renderInlineCode(line)}
                  </p>
                );
              }
            }
          });

          if (currentList.length > 0) {
            elements.push(
              <ul key={`ul-end-${index}`} className="list-disc pl-4 mb-2 text-xs text-gray-800">
                {...currentList}
              </ul>
            );
          }

          return <React.Fragment key={index}>{elements}</React.Fragment>;
        })}
      </div>
    );
  };

  const getSourceBadge = () => {
    const iconClass = "w-3.5 h-3.5 mr-1";
    switch (sourceType) {
      case 'website':
        return (
          <span className="inline-flex items-center text-3xs font-medium text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full mb-1">
            <Globe className={iconClass} /> Source: Website
          </span>
        );
      case 'pdf':
        return (
          <span className="inline-flex items-center text-3xs font-medium text-red-600 bg-red-50 px-2 py-0.5 rounded-full mb-1">
            <FileText className={iconClass} /> Source: PDF
          </span>
        );
      case 'youtube':
        return (
          <span className="inline-flex items-center text-3xs font-medium text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full mb-1">
            <Video className={iconClass} /> Source: YouTube Transcript
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className={`flex flex-col mb-4 ${isUser ? 'items-end' : 'items-start'}`}>
      {/* Source badge for AI messages */}
      {!isUser && getSourceBadge()}

      <div
        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm shadow-sm transition-all ${
          isUser
            ? 'bg-blue-600 text-white rounded-br-none'
            : 'bg-gray-50 border border-gray-150 text-gray-800 rounded-bl-none'
        }`}
      >
        {isUser ? (
          <p className="text-xs leading-relaxed whitespace-pre-wrap">{message.text}</p>
        ) : (
          renderMessageText(message.text)
        )}

        {/* Timestamp */}
        <span
          className={`block text-[9px] mt-1.5 text-right font-medium select-none ${
            isUser ? 'text-blue-100' : 'text-gray-400'
          }`}
        >
          {message.timestamp}
        </span>

        {/* Sources dropdown for AI messages */}
        {!isUser && message.sources && message.sources.length > 0 && (
          <div className="mt-2.5 pt-2.5 border-t border-gray-200">
            <details className="group cursor-pointer">
              <summary className="flex items-center text-3xs text-gray-500 hover:text-gray-700 font-semibold select-none">
                <Info className="w-3 h-3 mr-1" />
                Show retrieved context ({message.sources.length})
              </summary>
              <div className="mt-2 space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {message.sources.map((source, i) => (
                  <div
                    key={i}
                    className="p-1.5 bg-white border border-gray-100 rounded text-3xs text-gray-500 font-mono whitespace-pre-wrap leading-normal"
                  >
                    <span className="font-bold text-gray-400 block mb-0.5">Chunk #{i + 1}</span>
                    {source}
                  </div>
                ))}
              </div>
            </details>
          </div>
        )}
      </div>
    </div>
  );
};
