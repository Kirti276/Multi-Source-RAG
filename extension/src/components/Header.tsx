import React from 'react';
import { Minimize2, X, RefreshCw, Trash2, Globe, FileText, Video, AlertCircle } from 'lucide-react';
import type { SourceType } from '../types';

interface HeaderProps {
  sourceType: SourceType;
  isConnected: boolean | null;
  onMinimize: () => void;
  onClose: () => void;
  onClear: () => void;
  onRetryConnection: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  sourceType,
  isConnected,
  onMinimize,
  onClose,
  onClear,
  onRetryConnection,
}) => {
  const getSourceIcon = () => {
    switch (sourceType) {
      case 'website':
        return <Globe className="w-4 h-4 text-blue-500" />;
      case 'pdf':
        return <FileText className="w-4 h-4 text-red-500" />;
      case 'youtube':
        return <Video className="w-4 h-4 text-rose-600" />;
      default:
        return <AlertCircle className="w-4 h-4 text-gray-400" />;
    }
  };

  const getSourceLabel = () => {
    switch (sourceType) {
      case 'website':
        return 'Website';
      case 'pdf':
        return 'PDF';
      case 'youtube':
        return 'YouTube Video';
      default:
        return 'Analyzing Page...';
    }
  };

  return (
    <div className="flex items-center justify-between px-4 py-3 bg-white border-b border-gray-100 rounded-t-2xl select-none">
      <div className="flex items-center space-x-2.5">
        <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-blue-50">
          <span className="font-bold text-blue-600 text-sm">BG</span>
        </div>
        <div>
          <h1 className="font-semibold text-gray-900 text-sm leading-tight">BrowserGPT</h1>
          <div className="flex items-center space-x-1.5 mt-0.5">
            {getSourceIcon()}
            <span className="text-xs text-gray-500 font-medium">{getSourceLabel()}</span>
            <span className="text-gray-300 text-2xs">•</span>
            {isConnected === null ? (
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-gray-400 animate-pulse" />
            ) : isConnected ? (
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-green-500" title="Connected" />
            ) : (
              <button 
                onClick={onRetryConnection}
                className="flex items-center space-x-1 hover:text-red-700 focus:outline-none"
                title="Disconnected. Click to retry"
              >
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-red-500" />
                <RefreshCw className="w-2.5 h-2.5 text-red-500 animate-spin-hover" />
              </button>
            )}
          </div>
        </div>
      </div>
      
      <div className="flex items-center space-x-1">
        <button
          onClick={onClear}
          className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded-lg transition-colors focus:outline-none"
          title="Clear Chat History"
        >
          <Trash2 className="w-4 h-4" />
        </button>
        <button
          onClick={onMinimize}
          className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded-lg transition-colors focus:outline-none"
          title="Minimize Widget"
        >
          <Minimize2 className="w-4 h-4" />
        </button>
        <button
          onClick={onClose}
          className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors focus:outline-none"
          title="Close Widget"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
