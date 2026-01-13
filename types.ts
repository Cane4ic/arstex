
export interface CryptoAsset {
  id: string;
  symbol: string;
  name: string;
  image: string;
  price: number;
  change24h: number;
  volume: string;
  marketCap: string;
  chartData: { time: string; value: number }[];
}

export interface Order {
  price: number;
  amount: number;
  total: number;
  type: 'buy' | 'sell';
}

export enum ViewState {
  HOME = 'HOME',
  MARKETS = 'MARKETS',
  SPOT = 'SPOT',
  STOCKS = 'STOCKS',
  FOREX = 'FOREX',
  SIGN_IN = 'SIGN_IN',
  SIGN_UP = 'SIGN_UP',
  ADMIN_PANEL = 'ADMIN_PANEL',
  PROFILE = 'PROFILE'
}

export interface AiInsightResponse {
  analysis: string;
  sentiment: 'bullish' | 'bearish' | 'neutral';
  keyLevels: string[];
}

export type LanguageCode = 'en' | 'ru' | 'es' | 'fr' | 'de' | 'zh' | 'ja' | 'hi' | 'ar' | 'pt' | 'tr' | 'it' | 'ko' | 'vi' | 'th' | 'id' | 'nl' | 'pl';

export interface Language {
  code: LanguageCode;
  name: string;
  nativeName: string;
  flagCode: string;
}

export interface ChatMessage {
  id: string;
  text: string;
  sender: 'user' | 'bot' | 'admin';
  timestamp: Date;
}

export interface SupportTicket {
  id: string;
  userEmail: string | 'Guest';
  messages: ChatMessage[];
  status: 'open' | 'pending' | 'active' | 'closed'; // open=AI, pending=Waiting for Human, active=Human joined
  lastUpdated: number;
  hasUnreadAdmin: boolean;
  hasUnreadUser: boolean;
}

export interface SupportResponse {
  answer: string;
  transferToOperator: boolean;
}

export interface UserBalance {
  btc: number;
  usdt: number;
  eth: number;
}

export interface UserProfile {
  uid: string; // Unique 8-digit ID
  email: string;
  password: string; // In real app, this is hashed. Here stored plain for demo.
  balance: UserBalance;
  joinDate: number;
  kycStatus: 'unverified' | 'pending' | 'verified' | 'rejected';
  role: 'user' | 'admin' | 'operator';
}
