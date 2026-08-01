export interface Message {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
  sources?: string[];
}

export type SourceType = 'website' | 'pdf' | 'youtube' | 'unknown';

export interface ChatContext {
  url: string;
  title: string;
  content: string;
  sourceType: SourceType;
}

export interface ChatRequest {
  content: string;
  question: string;
}

export interface ChatResponse {
  answer: string;
  sources: string[];
}

export interface HealthResponse {
  status: string;
  api_token_configured: boolean;
}
