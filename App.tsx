
import React, { useState, useEffect, useRef } from 'react';
import { Navbar } from './components/Navbar';
import { Button } from './components/Button';
import { TradingChart } from './components/TradingChart';
import { OrderBook } from './components/OrderBook';
import { AiInsight } from './components/AiInsight';
import { MarketList } from './components/MarketList';
import { Footer } from './components/Footer';
import { EmailVerificationModal } from './components/EmailVerificationModal';
import { SupportChat } from './components/SupportChat';
import { AdminPanel } from './components/AdminPanel';
import { ViewState, CryptoAsset, Order, UserProfile } from './types';
import { fetchMarkets } from './services/coingecko';
import { generateVerificationCode, sendVerificationEmail } from './services/emailService';
import { userService } from './services/userService';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { 
  ArrowRight, ArrowLeft, ShieldCheck, Zap, Globe, TrendingUp, Mail, Lock, CheckCircle2, 
  Loader2, DollarSign, Search, ChevronLeft, ChevronRight, Copy, Wallet, Shield, Settings, 
  UserCircle, LayoutGrid, FileText, Users, Percent, BookUser, GitBranch, Webhook, Edit2, 
  Eye, EyeOff, Gift, Download, BookOpen, Disc
} from 'lucide-react';

// --- ORDER BOOK GENERATOR ---
const generateOrderBook = (currentPrice: number): { asks: Order[], bids: Order[] } => {
  const asks: Order[] = [];
  const bids: Order[] = [];
  for (let i = 0; i < 15; i++) {
    asks.push({
      price: currentPrice + (i + 1) * (currentPrice * 0.0005) + Math.random() * 5,
      amount: Math.random() * 2,
      total: 0,
      type: 'sell'
    });
    bids.push({
      price: currentPrice - (i + 1) * (currentPrice * 0.0005) - Math.random() * 5,
      amount: Math.random() * 2,
      total: 0,
      type: 'buy'
    });
  }
  asks.forEach(o => o.total = o.price * o.amount);
  bids.forEach(o => o.total = o.price * o.amount);
  return { asks, bids };
};

// --- CUSTOM SLIDER CAPTCHA ---
const SecuritySlider = ({ onVerify }: { onVerify: (val: boolean) => void }) => {
  const { t } = useLanguage();
  const [isDragging, setIsDragging] = useState(false);
  const [position, setPosition] = useState(0);
  const [verified, setVerified] = useState(false);
  const sliderRef = useRef<HTMLDivElement>(null);

  const handleStart = (e: React.MouseEvent | React.TouchEvent) => {
    if (verified) return;
    setIsDragging(true);
  };

  const handleMove = (e: any) => {
    if (!isDragging || verified) return;
    const sliderWidth = sliderRef.current?.offsetWidth || 300;
    const knobWidth = 50;
    const maxPos = sliderWidth - knobWidth;
    
    let clientX;
    if (e.type === 'touchmove') {
      clientX = e.touches[0].clientX;
    } else {
      clientX = e.clientX;
    }

    const rect = sliderRef.current?.getBoundingClientRect();
    if (!rect) return;
    
    let newX = clientX - rect.left - (knobWidth / 2);
    newX = Math.max(0, Math.min(newX, maxPos));
    setPosition(newX);

    if (newX >= maxPos - 5) {
      setVerified(true);
      setIsDragging(false);
      setPosition(maxPos);
      onVerify(true);
    }
  };

  const handleEnd = () => {
    if (verified) return;
    setIsDragging(false);
    setPosition(0);
  };

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMove);
      window.addEventListener('mouseup', handleEnd);
      window.addEventListener('touchmove', handleMove);
      window.addEventListener('touchend', handleEnd);
    } else {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleEnd);
      window.removeEventListener('touchmove', handleMove);
      window.removeEventListener('touchend', handleEnd);
    }
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleEnd);
      window.removeEventListener('touchmove', handleMove);
      window.removeEventListener('touchend', handleEnd);
    };
  }, [isDragging]);

  return (
    <div className="w-full py-4">
      <div className="text-xs text-gray-500 mb-2 flex justify-between items-center uppercase tracking-widest font-bold">
        <span>{t('verifyEmail')}</span>
        {verified && <span className="text-green-500 flex items-center gap-1"><CheckCircle2 size={12} /> {t('sliderVerified')}</span>}
      </div>
      <div 
        ref={sliderRef}
        className="relative h-12 bg-arstex-black border border-white/10 rounded-xl overflow-hidden select-none"
      >
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <span className={`text-xs font-medium transition-opacity duration-300 ${verified ? 'opacity-0' : 'text-gray-500'}`}>
            {t('sliderSlide')}
          </span>
        </div>
        <div 
          className="absolute left-0 top-0 h-full bg-blue-500/10 border-r border-blue-500/30 transition-all duration-75"
          style={{ width: position + 25 }}
        />
        <div 
          onMouseDown={handleStart}
          onTouchStart={handleStart}
          className={`absolute top-1 bottom-1 w-[42px] rounded-lg shadow-lg cursor-grab active:cursor-grabbing flex items-center justify-center transition-colors duration-300 ${verified ? 'bg-green-500' : 'bg-blue-600 hover:bg-blue-500'}`}
          style={{ left: position + 4 }}
        >
          {verified ? <CheckCircle2 size={20} className="text-white" /> : <ArrowRight size={20} className="text-white" />}
        </div>
      </div>
    </div>
  );
};

function AppContent() {
  const [currentView, setCurrentView] = useState<ViewState>(ViewState.HOME);
  const [homeAssets, setHomeAssets] = useState<CryptoAsset[]>([]);
  const [marketAssets, setMarketAssets] = useState<CryptoAsset[]>([]);
  const [selectedAsset, setSelectedAsset] = useState<CryptoAsset | null>(null);
  const [orderBook, setOrderBook] = useState(generateOrderBook(64000));
  
  // Market View States
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  
  const [loading, setLoading] = useState(true);
  const { t } = useLanguage();

  // Form states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreePolicy, setAgreePolicy] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [activeCode, setActiveCode] = useState('');

  // User State
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userRole, setUserRole] = useState<'admin' | 'operator' | 'user' | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [emailVisible, setEmailVisible] = useState(false);

  // Debounce hook for search
  useEffect(() => {
    if (currentView === ViewState.SIGN_UP || currentView === ViewState.SIGN_IN) {
        setIsVerified(false);
        setAgreePolicy(false);
        setEmail('');
        setPassword('');
        setConfirmPassword('');
        setIsProcessing(false);
    }
  }, [currentView]);

  // Load Home Data
  useEffect(() => {
    const loadHomeData = async () => {
      setLoading(true);
      const data = await fetchMarkets(1, 10);
      setHomeAssets(data);
      if (data.length > 0 && !selectedAsset) {
        setSelectedAsset(data[0]);
      }
      setLoading(false);
    };
    loadHomeData();
  }, []);

  // Load Markets Data (with Pagination and Search)
  useEffect(() => {
    if (currentView === ViewState.MARKETS) {
      const delayDebounceFn = setTimeout(async () => {
        setLoading(true);
        const data = await fetchMarkets(currentPage, 10, searchQuery);
        setMarketAssets(data);
        setLoading(false);
      }, 500);

      return () => clearTimeout(delayDebounceFn);
    }
  }, [currentView, currentPage, searchQuery]);

  // Reset page when searching
  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
    setCurrentPage(1); 
  };

  const handleAssetChange = (asset: CryptoAsset) => {
    setSelectedAsset(asset);
    setOrderBook(generateOrderBook(asset.price));
    setCurrentView(ViewState.SPOT);
    window.scrollTo(0, 0);
  };

  const handleCreateAccount = async () => {
    setIsProcessing(true);
    // Prepare registration but wait for email code
    const code = generateVerificationCode();
    setActiveCode(code);
    const sent = await sendVerificationEmail(email, code);
    setIsProcessing(false);
    if (sent) setShowVerifyModal(true);
  };

  const handleVerifyCode = async (enteredCode: string) => {
    if (enteredCode !== activeCode) {
       alert(t('invalidCode'));
       return;
    }
    setLoading(true);
    
    // Actually register the user in our mock DB
    try {
        const newUser = await userService.register(email, password);
        setCurrentUser(newUser);
        setIsAuthenticated(true);
        setUserRole('user');
        setCurrentView(ViewState.HOME);
        alert(t('successVerify'));
    } catch (e: any) {
        alert(e.message || "Registration failed");
    } finally {
        setLoading(false);
        setShowVerifyModal(false);
    }
  };

  const handleSignIn = async () => {
      setIsProcessing(true);
      try {
          const user = await userService.login(email, password);
          if (user) {
              setCurrentUser(user);
              setIsAuthenticated(true);
              setUserRole(user.role);
              
              if (user.role === 'admin' || user.role === 'operator') {
                  setCurrentView(ViewState.ADMIN_PANEL);
              } else {
                  setCurrentView(ViewState.HOME);
              }
          } else {
              alert('Invalid credentials');
          }
      } catch (e) {
          console.error(e);
          alert('Login failed');
      } finally {
          setIsProcessing(false);
      }
  };

  // --- RENDER FUNCTIONS ---

  const renderProfile = () => {
      if (!currentUser) return null;

      const sidebarItems = [
          { icon: LayoutGrid, label: t('profileTitle'), id: 'profile' },
          { icon: ShieldCheck, label: t('profileSecurity'), id: 'security' },
          { icon: FileText, label: t('profileIdentification'), id: 'kyc' },
          { icon: Users, label: t('profileReferral'), id: 'referral' },
          { icon: BookUser, label: t('profileAddresses'), id: 'addresses' },
          { icon: Settings, label: t('profileSettings'), id: 'settings' },
      ];

      const maskEmail = (email: string) => {
          if (emailVisible) return email;
          const [name, domain] = email.split('@');
          if (!name || !domain) return email;
          const maskedName = name.length > 3 ? `${name.substring(0, 2)}***${name.slice(-1)}` : `${name}***`;
          return `${maskedName}@${domain}`;
      };

      const copyToClipboard = (text: string) => {
          navigator.clipboard.writeText(text);
          alert(t('copied'));
      };

      return (
          <div className="pt-20 pb-12 bg-arstex-black min-h-screen">
              <div className="flex max-w-[1600px] mx-auto">
                  {/* Left Sidebar */}
                  <div className="w-64 flex-shrink-0 hidden lg:block pl-6 pr-4 sticky top-24 self-start h-[calc(100vh-100px)] overflow-y-auto custom-scrollbar">
                      <nav className="space-y-1">
                          {sidebarItems.map((item) => (
                              <button
                                  key={item.id}
                                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${
                                      item.id === 'profile' 
                                          ? 'bg-arstex-card text-blue-500 font-semibold border-l-2 border-blue-500' 
                                          : 'text-gray-400 hover:text-white hover:bg-white/5 border-l-2 border-transparent'
                                  }`}
                              >
                                  <item.icon size={20} />
                                  <span className="text-sm">{item.label}</span>
                              </button>
                          ))}
                      </nav>
                  </div>
                  
                  {/* Main Content */}
                  <div className="flex-1 pr-6 pl-4 min-w-0">
                      {/* Header */}
                      <div className="bg-arstex-card border border-white/5 rounded-xl p-8 mb-6 relative overflow-hidden">
                          <div className="flex items-start gap-6">
                              <div className="w-20 h-20 rounded-full bg-blue-500 flex items-center justify-center text-3xl font-bold text-white shadow-lg shadow-blue-900/20 flex-shrink-0">
                                  <UserCircle size={40} className="text-white/80" />
                              </div>
                              <div className="flex-1">
                                  <div className="flex items-center gap-3 mb-2">
                                      <span className="text-xl font-bold text-white">{t('setNickname')}</span>
                                      <button className="text-gray-500 hover:text-blue-400 transition-colors">
                                          <Edit2 size={14} />
                                      </button>
                                      <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-[#3D2619] text-[#FF9C41] border border-[#FF9C41]/30">
                                          {t('unverified')}
                                      </span>
                                  </div>
                                  
                                  <div className="flex flex-wrap gap-y-4 gap-x-12 text-sm">
                                      <div>
                                          <div className="text-gray-500 text-xs mb-1">{t('accountLabel')}</div>
                                          <div className="flex items-center gap-2 text-white font-medium">
                                              {maskEmail(currentUser.email)}
                                              <button 
                                                  onClick={() => setEmailVisible(!emailVisible)}
                                                  className="text-gray-500 hover:text-white"
                                              >
                                                  {emailVisible ? <EyeOff size={14} /> : <Eye size={14} />}
                                              </button>
                                          </div>
                                      </div>
                                      <div>
                                          <div className="text-gray-500 text-xs mb-1">{t('uid')}</div>
                                          <div className="flex items-center gap-2 text-white font-medium">
                                              {currentUser.uid}
                                              <button 
                                                  onClick={() => copyToClipboard(currentUser.uid)}
                                                  className="text-gray-500 hover:text-white"
                                              >
                                                  <Copy size={14} />
                                              </button>
                                          </div>
                                      </div>
                                      <div>
                                          <div className="text-gray-500 text-xs mb-1">{t('signupTime')}</div>
                                          <div className="text-white font-medium">
                                              {new Date(currentUser.joinDate).toLocaleString()}
                                          </div>
                                      </div>
                                      <div>
                                          <div className="text-gray-500 text-xs mb-1 flex items-center gap-1">
                                              {t('lastLogin')} <ChevronRight size={12} />
                                          </div>
                                          <div className="text-white font-medium">
                                              {new Date().toLocaleString()} (95.67.82.167)
                                          </div>
                                      </div>
                                  </div>
                              </div>
                          </div>
                      </div>

                      {/* Assets Banner */}
                      <div className="bg-gradient-to-r from-[#2B281E] to-[#151921] border border-[#FCD535]/10 rounded-xl p-6 mb-6 flex flex-col sm:flex-row items-center justify-between gap-4">
                          <div className="flex items-center gap-4">
                              <div className="w-10 h-10 rounded-full bg-[#FCD535]/20 flex items-center justify-center text-[#FCD535]">
                                  <DollarSign size={24} />
                              </div>
                              <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                                  <span className="text-white font-bold">{t('noAsset')}</span>
                                  <span className="hidden sm:block w-[1px] h-4 bg-gray-600/50"></span>
                                  <span className="text-[#FCD535] text-sm font-medium">{t('depositReward')}</span>
                              </div>
                          </div>
                          <Button className="bg-blue-600 hover:bg-blue-500 text-white border-none px-6 shadow-none">
                              <Wallet className="mr-2" size={16} />
                              {t('depositNow')}
                          </Button>
                      </div>

                      {/* Referral Widget Only - Expanded since Hot Events is gone */}
                      <div className="bg-arstex-card border border-white/5 rounded-xl p-6 hover:border-white/10 transition-colors">
                          <div className="flex justify-between items-start mb-4">
                              <div className="flex items-center gap-3 text-blue-400">
                                  <Gift size={24} />
                                  <h4 className="text-lg font-bold text-white">{t('referralTitle')}</h4>
                              </div>
                              <ChevronRight size={20} className="text-gray-500" />
                          </div>
                          <p className="text-sm text-gray-400 mb-4">{t('referralDesc')}</p>
                          <div className="bg-black/30 rounded-lg px-4 py-3 flex justify-between items-center border border-white/5">
                              <span className="text-sm text-gray-300 truncate font-mono">https://www.arstex.com/r/{currentUser.uid.slice(0,6)}</span>
                              <div 
                                className="flex items-center gap-2 text-gray-500 hover:text-white cursor-pointer transition-colors"
                                onClick={() => copyToClipboard(`https://www.arstex.com/r/${currentUser.uid.slice(0,6)}`)}
                              >
                                  <span className="text-xs uppercase font-bold tracking-wider hidden sm:inline-block">{t('copy')}</span>
                                  <Copy size={16} />
                              </div>
                          </div>
                      </div>
                  </div>
              </div>
          </div>
      );
  };

  const renderHome = () => (
    <div className="flex flex-col min-h-screen bg-arstex-black">
      <section className="relative overflow-hidden pt-28 pb-32 text-center">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <h1 className="text-5xl md:text-7xl font-bold tracking-tight mb-6 text-white leading-[1.1]">
            {t('heroTitle').split(' ').map((word, i) => i === 1 ? <span key={i} className="text-blue-500"> {word} </span> : word + ' ')}
          </h1>
          <p className="text-xl text-gray-400 max-w-2xl mx-auto mb-10">
            {t('heroSub')}
          </p>
          <div className="flex flex-col sm:flex-row justify-center gap-4">
            <Button size="lg" onClick={() => setCurrentView(ViewState.SPOT)}>
              {t('startTrading')} <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
            <Button variant="secondary" size="lg" onClick={() => setCurrentView(ViewState.MARKETS)}>{t('viewMarkets')}</Button>
          </div>
        </div>
      </section>

      <section className="py-12 bg-arstex-black">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold text-white">{t('marketTrend')}</h2>
                <button 
                  onClick={() => setCurrentView(ViewState.MARKETS)}
                  className="text-sm text-gray-400 hover:text-white flex items-center gap-1 transition-colors"
                >
                    {t('viewAllMarkets')} <ArrowRight className="h-4 w-4" />
                </button>
            </div>
            <MarketList assets={homeAssets} onTrade={handleAssetChange} loading={loading && homeAssets.length === 0} />
        </div>
      </section>

      <section className="py-24 bg-arstex-black border-t border-white/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
                <h2 className="text-3xl font-bold text-white mb-4">{t('whyArstex')}</h2>
                <p className="text-gray-400">{t('builtFor')}</p>
            </div>
            <div className="grid md:grid-cols-3 gap-8">
                <div className="p-8 bg-arstex-card rounded-2xl border border-white/5">
                    <ShieldCheck className="text-blue-500 mb-6" size={40} />
                    <h3 className="text-xl font-bold text-white mb-2">{t('secureStorage')}</h3>
                    <p className="text-gray-500 text-sm">{t('secureStorageSub')}</p>
                </div>
                <div className="p-8 bg-arstex-card rounded-2xl border border-white/5">
                    <Zap className="text-blue-500 mb-6" size={40} />
                    <h3 className="text-xl font-bold text-white mb-2">{t('fastExec')}</h3>
                    <p className="text-gray-500 text-sm">{t('fastExecSub')}</p>
                </div>
                <div className="p-8 bg-arstex-card rounded-2xl border border-white/5">
                    <TrendingUp className="text-blue-500 mb-6" size={40} />
                    <h3 className="text-xl font-bold text-white mb-2">{t('aiInsights')}</h3>
                    <p className="text-gray-500 text-sm">{t('aiInsightsSub')}</p>
                </div>
            </div>
        </div>
      </section>
    </div>
  );

  const renderSpot = () => (
    <div className="pt-20 pb-12 bg-arstex-black min-h-screen px-4">
      <div className="max-w-[1600px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 space-y-4">
          <div className="bg-arstex-card rounded-xl border border-white/5 p-4 flex items-center justify-between">
            {selectedAsset && (
              <div className="flex items-center gap-4">
                <img src={selectedAsset.image} className="w-10 h-10 rounded-full" alt="" />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xl font-bold text-white">{selectedAsset.symbol}/USD</span>
                  </div>
                  <div className="text-2xl font-bold text-blue-400">
                    ${selectedAsset.price.toLocaleString()}
                  </div>
                </div>
              </div>
            )}
            <div className="flex gap-2">
              <Button variant="outline" size="sm">{t('technical')}</Button>
              <Button variant="outline" size="sm">{t('depth')}</Button>
            </div>
          </div>
          {selectedAsset && (
            <div className="relative">
              <TradingChart data={selectedAsset.chartData} color={selectedAsset.change24h >= 0 ? "#10B981" : "#EF4444"} />
              <div className="absolute top-4 left-6 z-10">
                <h3 className="text-gray-400 text-xs font-semibold uppercase tracking-wider">{t('priceAction')}</h3>
              </div>
            </div>
          )}
          {selectedAsset && <AiInsight asset={selectedAsset.symbol} price={selectedAsset.price} change={selectedAsset.change24h} />}
        </div>
        <div className="lg:col-span-4 space-y-4">
          <OrderBook asks={orderBook.asks} bids={orderBook.bids} currentPrice={selectedAsset?.price || 0} />
          <div className="bg-arstex-card rounded-xl border border-white/5 p-6">
            <div className="flex gap-4 mb-6">
                <button className="flex-1 py-2 border-b-2 border-blue-500 text-blue-500 font-bold">{t('buy')}</button>
                <button className="flex-1 py-2 border-b-2 border-transparent text-gray-500 hover:text-white">{t('sell')}</button>
            </div>
            <div className="space-y-4">
                <div>
                    <label className="text-xs text-gray-500 mb-1 block">{t('amount')} ({selectedAsset?.symbol})</label>
                    <input type="number" className="w-full bg-arstex-black border border-white/10 rounded-lg p-3 text-white focus:border-blue-500 outline-none" placeholder="0.00" />
                </div>
                <div className="pt-2">
                    <Button variant="primary" className="w-full py-4 text-base font-bold">{t('buy')} {selectedAsset?.symbol}</Button>
                </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const renderAuth = (isSignUp: boolean) => {
    const isFormValid = isSignUp ? email && password && password === confirmPassword && agreePolicy && isVerified : email && password;
    return (
      <div className="min-h-screen pt-32 pb-12 flex items-center justify-center bg-arstex-black px-4">
          <div className="max-w-md w-full bg-arstex-card border border-white/5 rounded-2xl p-8 shadow-2xl">
              <div className="text-center mb-10">
                  <h2 className="text-3xl font-bold text-white mb-2">{isSignUp ? t('createAccount') : t('welcomeBack')}</h2>
                  <p className="text-gray-500">{t('secureAccess')}</p>
              </div>
              <form className="space-y-5" onSubmit={(e) => e.preventDefault()}>
                  <div className="relative">
                      <Mail className="absolute left-3 top-3.5 text-gray-500" size={18} />
                      <input 
                        type="email" 
                        placeholder={t('emailPlaceholder')} 
                        value={email} 
                        onChange={(e) => setEmail(e.target.value)} 
                        className="w-full bg-arstex-black border border-white/10 rounded-lg pl-10 pr-4 py-3.5 text-white outline-none focus:border-blue-500" 
                      />
                  </div>
                  <div className="relative">
                      <Lock className="absolute left-3 top-3.5 text-gray-500" size={18} />
                      <input 
                        type="password" 
                        placeholder={t('passwordPlaceholder')} 
                        value={password} 
                        onChange={(e) => setPassword(e.target.value)} 
                        className="w-full bg-arstex-black border border-white/10 rounded-lg pl-10 pr-4 py-3.5 text-white outline-none focus:border-blue-500" 
                      />
                  </div>
                  {isSignUp && (
                      <>
                          <div className="relative">
                              <Lock className="absolute left-3 top-3.5 text-gray-500" size={18} />
                              <input 
                                type="password" 
                                placeholder={t('confirmPlaceholder')} 
                                value={confirmPassword} 
                                onChange={(e) => setConfirmPassword(e.target.value)} 
                                className="w-full bg-arstex-black border border-white/10 rounded-lg pl-10 pr-4 py-3.5 text-white outline-none focus:border-blue-500" 
                              />
                          </div>
                          <div className="flex items-start gap-3 py-2">
                              <input type="checkbox" checked={agreePolicy} onChange={(e) => setAgreePolicy(e.target.checked)} className="mt-1 custom-checkbox w-4 h-4 bg-arstex-black border border-white/10 rounded text-blue-500" />
                              <label className="text-xs text-gray-400 leading-normal">{t('terms')}</label>
                          </div>
                          <SecuritySlider onVerify={setIsVerified} />
                      </>
                  )}
                  <Button 
                    className="w-full py-4 font-bold" 
                    disabled={!isFormValid || isProcessing} 
                    onClick={isSignUp ? handleCreateAccount : handleSignIn}
                  >
                      {isProcessing ? t('processing') : (isSignUp ? t('createAccount') : t('signIn'))}
                  </Button>
              </form>
              <div className="mt-8 text-center text-sm text-gray-500">
                  {isSignUp ? t('alreadyAccount') : t('noAccount')}
                  <button onClick={() => setCurrentView(isSignUp ? ViewState.SIGN_IN : ViewState.SIGN_UP)} className="ml-2 text-blue-400 hover:underline">{isSignUp ? t('signIn') : t('signUp')}</button>
              </div>
          </div>
      </div>
    );
  };

  if (currentView === ViewState.ADMIN_PANEL) {
      if (!isAuthenticated || (userRole !== 'admin' && userRole !== 'operator')) {
          setCurrentView(ViewState.HOME);
          return null;
      }
      return <AdminPanel role={userRole} onLogout={() => { setIsAuthenticated(false); setUserRole(null); setCurrentUser(null); setCurrentView(ViewState.HOME); setEmail(''); }} />;
  }

  return (
    <div className="min-h-screen bg-arstex-black text-white font-sans">
      <Navbar currentView={currentView} setView={setCurrentView} isAuthenticated={isAuthenticated} />
      <main>
        {currentView === ViewState.HOME && renderHome()}
        {currentView === ViewState.MARKETS && (
          <div className="pt-24 pb-12 bg-arstex-black min-h-screen px-4 md:px-8">
            <div className="max-w-7xl mx-auto">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
                <div>
                  <h1 className="text-3xl font-bold text-white mb-2">{t('marketOverview')}</h1>
                  <p className="text-gray-400">{t('marketSub')}</p>
                </div>
                {/* Search Input */}
                <div className="relative w-full md:w-80">
                  <Search className="absolute left-3 top-3.5 text-gray-500" size={18} />
                  <input 
                    type="text" 
                    placeholder="Search Coin..."
                    value={searchQuery}
                    onChange={handleSearchChange}
                    className="w-full bg-arstex-card border border-white/10 rounded-xl pl-10 pr-4 py-3 text-white focus:border-blue-500 outline-none transition-colors"
                  />
                </div>
              </div>
              
              <MarketList assets={marketAssets} onTrade={handleAssetChange} loading={loading} />
              
              {/* Pagination Controls */}
              <div className="flex items-center justify-center gap-4 mt-8">
                <button 
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={currentPage === 1 || loading}
                  className="p-3 rounded-xl bg-arstex-card border border-white/10 text-white hover:bg-white/5 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  <ChevronLeft size={20} />
                </button>
                <span className="text-sm font-medium text-gray-400">Page {currentPage}</span>
                <button 
                  onClick={() => setCurrentPage(p => p + 1)}
                  disabled={loading || marketAssets.length < 10} // Simple check for end of list
                  className="p-3 rounded-xl bg-arstex-card border border-white/10 text-white hover:bg-white/5 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  <ChevronRight size={20} />
                </button>
              </div>
            </div>
          </div>
        )}
        {currentView === ViewState.SPOT && renderSpot()}
        {currentView === ViewState.STOCKS && (
            <div className="pt-32 pb-20 text-center text-gray-500">
                <DollarSign size={64} className="mx-auto mb-4 opacity-20" />
                <h2 className="text-2xl font-bold text-white mb-2">{t('stocks')}</h2>
                <p>{t('comingSoon')}</p>
                <Button variant="ghost" className="mt-6" onClick={() => setCurrentView(ViewState.HOME)}>{t('goBack')}</Button>
            </div>
        )}
        {currentView === ViewState.FOREX && (
             <div className="pt-32 pb-20 text-center text-gray-500">
                <Globe size={64} className="mx-auto mb-4 opacity-20" />
                <h2 className="text-2xl font-bold text-white mb-2">{t('forex')}</h2>
                <p>{t('comingSoon')}</p>
                <Button variant="ghost" className="mt-6" onClick={() => setCurrentView(ViewState.HOME)}>{t('goBack')}</Button>
            </div>
        )}
        {currentView === ViewState.SIGN_IN && renderAuth(false)}
        {currentView === ViewState.SIGN_UP && renderAuth(true)}
        {currentView === ViewState.PROFILE && renderProfile()}
      </main>
      <Footer setView={setCurrentView} />
      <SupportChat />
      {showVerifyModal && (
        <EmailVerificationModal email={email} onVerify={handleVerifyCode} onClose={() => setShowVerifyModal(false)} onResend={() => alert(t('resent'))} />
      )}
    </div>
  );
}

function App() {
  return (
    <LanguageProvider>
      <AppContent />
    </LanguageProvider>
  );
}

export default App;
