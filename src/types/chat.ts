export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  image?: string;
  reactions?: string[];
  error?: boolean;
}

export interface ChatSession {
  id: string;
  title: string;
  messages: Message[];
  createdAt: number;
  updatedAt: number;
}

export interface Persona {
  name: string;
  avatar: string;
  tone: 'Professional' | 'Friendly' | 'Creative';
  imageStyle: string;
  artisticMedium: string;
}

export interface UserProfile {
  name: string;
  avatar: string;
}
