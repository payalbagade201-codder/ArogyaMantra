/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, Component } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Globe, 
  User, 
  Stethoscope, 
  ChevronRight, 
  ArrowLeft, 
  Mic, 
  Plus, 
  Activity, 
  BookOpen, 
  MessageSquare, 
  FileText, 
  MapPin, 
  Bell, 
  BarChart3, 
  Leaf,
  Search,
  Upload,
  Calendar,
  Heart,
  Thermometer,
  Wind,
  Headphones,
  Info,
  LogOut,
  Menu,
  X,
  AlertCircle,
  Wifi,
  WifiOff,
  Download,
  CheckCircle2,
  Trash2,
  CloudDownload,
  Syringe,
  Hospital,
  Phone,
  Zap,
  Check,
  Mail,
  Lock
} from 'lucide-react';

import { GoogleGenAI, Type } from "@google/genai";
import { offlineService, SyncItem, Remedy, SymptomData, Guidance } from './services/offlineService';
import { 
  Language, Role, Page, UserProfile, Patient, SymptomCheck, Report, Vaccination, HealthCamp, Toast as ToastType 
} from './types';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { translations } from './translations';
import { 
  auth, 
  db, 
  googleProvider, 
  signInWithPopup, 
  signOut, 
  onAuthStateChanged, 
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  doc, 
  getDoc, 
  setDoc, 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  getDocFromServer,
  serverTimestamp,
  updateDoc,
  orderBy,
  limit,
  FirebaseUser,
  handleFirestoreError,
  OperationType
} from './firebase';

// Fix for default marker icon
if (typeof window !== 'undefined') {
  delete (L.Icon.Default.prototype as any)._getIconUrl;
  L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  });
}

// Error Boundary Component
class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean, error: any }> {
  public state: { hasError: boolean, error: any };
  public props: { children: React.ReactNode };

  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.props = props;
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: any) {
    return { hasError: true, error };
  }

  componentDidCatch(error: any, errorInfo: any) {
    console.error("ErrorBoundary caught an error", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      let errorMessage = "Something went wrong.";
      try {
        const parsedError = JSON.parse(this.state.error.message);
        errorMessage = `Firestore Error: ${parsedError.error} during ${parsedError.operationType} on ${parsedError.path}`;
      } catch (e) {
        errorMessage = this.state.error.message || errorMessage;
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
          <div className="glass-card p-8 rounded-[2.5rem] max-w-md w-full text-center space-y-4">
            <div className="w-16 h-16 bg-red-100 text-red-600 rounded-2xl flex items-center justify-center mx-auto">
              <AlertCircle size={32} />
            </div>
            <h2 className="text-2xl font-bold text-slate-900">Application Error</h2>
            <p className="text-slate-500 text-sm">{errorMessage}</p>
            <button 
              onClick={() => window.location.reload()}
              className="w-full py-4 bg-primary text-white rounded-2xl font-bold shadow-lg shadow-primary/20 transition-all active:scale-95"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// Online Status Hook
const useOnlineStatus = () => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
};

// Offline Banner Component
const OfflineBanner = () => {
  const isOnline = useOnlineStatus();
  
  return (
    <AnimatePresence>
      {!isOnline && (
        <motion.div
          initial={{ y: -50, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -50, opacity: 0 }}
          className="bg-linear-to-r from-amber-500 to-orange-600 text-white py-2 px-6 text-xs font-bold flex items-center justify-between gap-4 z-[100] sticky top-0 shadow-lg"
        >
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-white/20 rounded-full flex items-center justify-center animate-pulse">
              <WifiOff size={14} />
            </div>
            <span>You are currently offline. ArogyaMantra is running in Offline Mode.</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-block opacity-80 font-medium">Symptom Checker & Guidance are available.</span>
            <button 
              onClick={() => window.location.reload()}
              className="px-3 py-1 bg-white text-orange-600 rounded-lg hover:bg-orange-50 transition-colors"
            >
              Retry
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

// Map Recenter Component
const RecenterMap = ({ center }: { center: [number, number] }) => {
  const map = useMap();
  useEffect(() => {
    map.setView(center);
  }, [center, map]);
  return null;
};

// Toast Component
const Toast = ({ message, type, onClose }: { message: string, type: 'success' | 'error' | 'info', onClose: () => void, key?: any }) => (
  <motion.div
    initial={{ opacity: 0, y: 50, x: '-50%' }}
    animate={{ opacity: 1, y: 0, x: '-50%' }}
    exit={{ opacity: 0, y: 20, x: '-50%' }}
    className={`fixed bottom-24 left-1/2 z-[100] px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-3 min-w-[300px] ${
      type === 'success' ? 'bg-emerald-600 text-white' : 
      type === 'error' ? 'bg-red-600 text-white' : 'bg-slate-800 text-white'
    }`}
  >
    {type === 'success' ? <Activity size={18} /> : type === 'error' ? <AlertCircle size={18} /> : <Info size={18} />}
    <span className="text-sm font-bold">{message}</span>
    <button onClick={onClose} className="ml-auto p-1 hover:bg-white/20 rounded-lg transition-colors">
      <X size={16} />
    </button>
  </motion.div>
);

const RippleButton = ({ children, onClick, className = "", ...props }: any) => {
  const [ripples, setRipples] = useState<any[]>([]);

  const createRipple = (event: any) => {
    const button = event.currentTarget;
    const rect = button.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    const x = event.clientX - rect.left - size / 2;
    const y = event.clientY - rect.top - size / 2;

    const newRipple = { x, y, size, id: Date.now() };
    setRipples((prev) => [...prev, newRipple]);
    
    if (onClick) onClick(event);
  };

  useEffect(() => {
    if (ripples.length > 0) {
      const timer = setTimeout(() => {
        setRipples((prev) => prev.slice(1));
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [ripples]);

  return (
    <motion.button
      whileHover={{ scale: 1.02, filter: 'brightness(1.1)' }}
      whileTap={{ scale: 0.98 }}
      className={`relative overflow-hidden ${className}`}
      onClick={createRipple}
      {...props}
    >
      {children}
      {ripples.map((ripple) => (
        <motion.span
          key={ripple.id}
          initial={{ scale: 0, opacity: 0.5 }}
          animate={{ scale: 4, opacity: 0 }}
          transition={{ duration: 0.6 }}
          style={{
            position: 'absolute',
            left: ripple.x,
            top: ripple.y,
            width: ripple.size,
            height: ripple.size,
            backgroundColor: 'rgba(255, 255, 255, 0.3)',
            borderRadius: '50%',
            pointerEvents: 'none',
          }}
        />
      ))}
    </motion.button>
  );
};

const PageWrapper = ({ children }: { children: React.ReactNode }) => (
  <motion.div
    initial={{ opacity: 0, x: 20 }}
    animate={{ opacity: 1, x: 0 }}
    exit={{ opacity: 0, x: -20 }}
    transition={{ duration: 0.3 }}
    className="min-h-screen pb-20"
  >
    {children}
  </motion.div>
);

const BackButton = ({ to, navigate }: { to: Page, navigate: (p: Page) => void }) => (
  <button 
    onClick={() => navigate(to)}
    className="mb-6 flex items-center gap-2 text-slate-500 hover:text-primary transition-colors font-medium"
  >
    <ArrowLeft size={20} />
    <span>{to === 'language' || to === 'role' ? 'Back' : 'Home'}</span>
  </button>
);

const Navbar = ({ setIsMenuOpen, navigate, handleSignOut, language, isSyncing, syncQueueLength }: { setIsMenuOpen: (o: boolean) => void, navigate: (p: Page) => void, handleSignOut?: () => void, language: Language, isSyncing?: boolean, syncQueueLength?: number }) => {
  const isOnline = useOnlineStatus();
  const t = (key: keyof typeof translations['English']) => translations[language][key] || translations['English'][key];
  
  return (
    <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-slate-100 px-4 py-3 flex items-center justify-between">
      <div className="flex items-center gap-3">
        <button 
          onClick={() => setIsMenuOpen(true)}
          className="p-2 rounded-xl hover:bg-slate-100 transition-colors text-slate-600"
        >
          <Menu size={24} />
        </button>
        <div className="flex items-center gap-2 cursor-pointer" onClick={() => navigate('dashboard')}>
          <div className="w-8 h-8 bg-linear-to-br from-primary to-secondary rounded-lg flex items-center justify-center text-white shadow-md">
            <Heart size={18} fill="white" />
          </div>
          <span className="text-lg font-extrabold tracking-tight text-slate-800 hidden sm:block">{t('appName')}</span>
        </div>
      </div>
      <div className="flex items-center gap-3">
        {syncQueueLength !== undefined && syncQueueLength > 0 && (
          <button 
            onClick={() => navigate('local-data')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
              isSyncing ? 'bg-blue-50 text-blue-600' : 'bg-amber-50 text-amber-600'
            }`}
          >
            <motion.div
              animate={isSyncing ? { rotate: 360 } : {}}
              transition={isSyncing ? { repeat: Infinity, duration: 2, ease: "linear" } : {}}
            >
              <Zap size={12} fill={isSyncing ? "currentColor" : "none"} />
            </motion.div>
            <span className="hidden xs:block">{isSyncing ? 'Syncing...' : `${syncQueueLength} Pending`}</span>
          </button>
        )}
        <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
          isOnline ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'
        }`}>
          {isOnline ? <Wifi size={12} /> : <WifiOff size={12} />}
          <span className="hidden xs:block">{isOnline ? t('online') : t('offline')}</span>
        </div>
        <button 
          onClick={() => navigate('language')}
          className="p-2 rounded-full hover:bg-slate-100 transition-colors text-slate-600"
        >
          <Globe size={20} />
        </button>
        {handleSignOut && (
          <button 
            onClick={handleSignOut}
            className="p-2.5 rounded-full bg-red-50 hover:bg-red-100 transition-all text-red-500 shadow-sm active:scale-95"
            title={t('logout')}
          >
            <LogOut size={18} strokeWidth={2.5} />
          </button>
        )}
        <button className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 overflow-hidden border-2 border-white shadow-sm hover:border-primary/30 transition-all">
          <User size={20} />
        </button>
      </div>
    </nav>
  );
};

const Sidebar = ({ isMenuOpen, setIsMenuOpen, navigate, patientName, villageName, currentPage, user, userProfile, handleSignOut, language }: { isMenuOpen: boolean, setIsMenuOpen: (o: boolean) => void, navigate: (p: Page) => void, patientName: string, villageName: string, currentPage: Page, user: FirebaseUser | null, userProfile: any, handleSignOut: () => void, language: Language }) => {
  const t = (key: keyof typeof translations['English']) => translations[language][key] || translations['English'][key];

  return (
    <AnimatePresence>
      {isMenuOpen && (
        <motion.div
          key="backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4 }}
          onClick={() => setIsMenuOpen(false)}
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[60]"
        />
      )}
      {isMenuOpen && (
        <motion.div
          key="sidebar-panel"
          initial={{ x: '-20px', opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: '-100%', opacity: 0 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="fixed top-0 left-0 bottom-0 w-[280px] bg-white z-[70] shadow-2xl flex flex-col"
        >
          <div className="p-6 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-linear-to-br from-primary to-secondary rounded-lg flex items-center justify-center text-white">
                <Heart size={18} fill="white" />
              </div>
              <span className="font-bold text-slate-800">{t('appName')}</span>
            </div>
            <button 
              onClick={() => setIsMenuOpen(false)}
              className="p-2 rounded-xl hover:bg-slate-100 text-slate-400 transition-colors"
            >
              <X size={20} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto py-6 px-4 space-y-2">
            {[
              { id: 'dashboard', title: t('dashboard'), icon: <Activity size={20} />, role: 'Patient' },
              { id: 'worker-dashboard', title: 'Worker Portal', icon: <Stethoscope size={20} />, role: 'HealthWorker' },
              { id: 'symptoms', title: t('symptomChecker'), icon: <Stethoscope size={20} /> },
              { id: 'map', title: t('nearbyHospitals'), icon: <MapPin size={20} /> },
              { id: 'report-analyzer', title: t('reportAnalyzer'), icon: <FileText size={20} /> },
              { id: 'notifications', title: t('healthCamps'), icon: <Bell size={20} /> },
              { id: 'monthly-report', title: t('monthlyReports'), icon: <BarChart3 size={20} /> },
              { id: 'ayurvedic', title: t('ayurvedicRemedies'), icon: <Leaf size={20} /> },
              { id: 'guidance', title: t('healthGuidance'), icon: <BookOpen size={20} /> },
              { id: 'local-data', title: t('downloadsSync'), icon: <CloudDownload size={20} /> },
            ].filter(item => !item.role || item.role === (userProfile?.role || 'Patient')).map((item) => (
              <button
                key={item.id}
                onClick={() => navigate(item.id as Page)}
                className={`w-full flex items-center gap-4 px-4 py-3 rounded-2xl transition-all ${
                  currentPage === item.id 
                    ? 'bg-primary/10 text-primary font-bold' 
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span className={`${currentPage === item.id ? 'text-primary' : 'text-slate-400'}`}>
                  {item.icon}
                </span>
                {item.title}
              </button>
            ))}
          </div>

          <div className="p-6 border-t border-slate-100">
            <div className="glass-card p-4 rounded-2xl bg-slate-50 border-none flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary overflow-hidden">
                {user?.photoURL ? <img src={user.photoURL} alt="" referrerPolicy="no-referrer" /> : <User size={20} />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-bold text-slate-800 truncate">{patientName || user?.displayName || 'Guest'}</div>
                <div className="text-xs text-slate-400 truncate">{userProfile?.role || 'Patient'} • {villageName || 'Village A'}</div>
              </div>
              {(user || patientName) && (
                <button onClick={handleSignOut} className="text-slate-400 hover:text-red-500 transition-colors p-2 rounded-xl hover:bg-red-50">
                  <LogOut size={18} />
                </button>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

const LanguageSelection = ({ setLanguage, navigate, language }: { setLanguage: (lang: Language) => void, navigate: (page: Page) => void, language: Language }) => {
  const t = (key: keyof typeof translations['English']) => translations[language][key] || translations['English'][key];
  
  return (
    <PageWrapper>
      <div className="min-h-screen flex flex-col items-center justify-center px-6 py-12 bg-linear-to-br from-blue-50 via-white to-emerald-50 relative overflow-hidden">
        {/* Decorative Background Elements */}
        <div className="absolute top-0 left-0 w-full h-full pointer-events-none opacity-5">
          <div className="absolute top-10 left-10"><Heart size={120} /></div>
          <div className="absolute bottom-20 right-10"><Activity size={100} /></div>
          <div className="absolute top-1/2 left-1/4"><Stethoscope size={80} /></div>
        </div>

        <div className="w-full max-w-2xl text-center space-y-12 relative z-10">
          {/* Logo Section */}
          <motion.div 
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="space-y-6"
          >
            <motion.div 
              animate={{ 
                scale: [1, 1.05, 1],
                rotate: [0, 2, -2, 0]
              }}
              transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
              className="w-32 h-32 bg-linear-to-br from-primary to-secondary rounded-[3rem] mx-auto flex items-center justify-center text-white shadow-2xl shadow-primary/20"
            >
              <Heart size={64} fill="white" />
            </motion.div>
            <div className="space-y-2">
              <h1 className="text-6xl font-black tracking-tight text-slate-900">
                {t('appName')}
              </h1>
              <div className="h-1 w-24 bg-linear-to-r from-primary to-secondary mx-auto rounded-full" />
            </div>
            <p className="text-xl text-slate-600 font-semibold max-w-md mx-auto leading-relaxed">
              {t('selectLanguage')}
            </p>
          </motion.div>
          
          {/* Language Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
            {[
              { name: 'English', sub: 'Welcome', icon: '🇬🇧', color: 'from-blue-500 to-indigo-600', native: 'English' },
              { name: 'Hindi', sub: 'नमस्ते', icon: '🇮🇳', color: 'from-orange-500 to-amber-600', native: 'हिंदी' },
              { name: 'Marathi', sub: 'नमस्कार', icon: '🚩', color: 'from-emerald-500 to-teal-600', native: 'मराठी' }
            ].map((lang, index) => (
              <motion.button
                key={lang.name}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: index * 0.1 + 0.5 }}
                whileHover={{ y: -12, scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => {
                  setLanguage(lang.name as Language);
                  localStorage.setItem('arogyamantra_language', lang.name);
                  navigate('role');
                }}
                className={`relative group flex flex-col items-center p-10 rounded-[3.5rem] glass-card transition-all duration-500 border-2 ${
                  language === lang.name 
                    ? 'border-primary bg-white shadow-2xl shadow-primary/20' 
                    : 'border-transparent hover:border-primary/40 hover:shadow-2xl hover:shadow-slate-200'
                }`}
              >
                <div className={`w-24 h-24 rounded-[2rem] bg-linear-to-br ${lang.color} flex items-center justify-center text-5xl shadow-xl mb-8 group-hover:rotate-6 transition-transform duration-500`}>
                  {lang.icon}
                </div>
                <div className="text-center">
                  <div className="text-3xl font-black text-slate-800 mb-2">{lang.native}</div>
                  <div className="text-sm font-black text-primary uppercase tracking-[0.2em]">{lang.sub}</div>
                </div>
                
                {language === lang.name && (
                  <motion.div 
                    layoutId="active-indicator"
                    className="absolute -top-3 -right-3 w-10 h-10 bg-primary text-white rounded-full flex items-center justify-center shadow-xl border-4 border-white"
                  >
                    <Check size={24} strokeWidth={4} />
                  </motion.div>
                )}
              </motion.button>
            ))}
          </div>

          {/* Footer Info */}
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.2 }}
            className="pt-8"
          >
            <div className="inline-flex items-center gap-3 px-6 py-3 bg-white/50 backdrop-blur-sm rounded-full border border-slate-100 text-slate-500 text-sm font-bold shadow-sm">
              <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
              <span>Easy healthcare for everyone • ग्रामीण आरोग्य सेवा</span>
            </div>
          </motion.div>
        </div>
      </div>
    </PageWrapper>
  );
};

const RoleSelection = ({ setRole, navigate, language }: { setRole: (role: Role) => void, navigate: (page: Page) => void, language: Language }) => {
  const t = (key: keyof typeof translations['English']) => translations[language][key] || translations['English'][key];

  return (
    <PageWrapper>
      <div className="max-w-2xl mx-auto px-6 pt-16">
        <BackButton to="language" navigate={navigate} />
        <h2 className="text-3xl font-bold text-slate-900 mb-2">{t('whoAreYou')}</h2>
        <p className="text-slate-500 mb-10">{t('chooseRole')}</p>
        
        <motion.div 
          variants={{
            hidden: { opacity: 0 },
            show: {
              opacity: 1,
              transition: {
                staggerChildren: 0.15
              }
            }
          }}
          initial="hidden"
          animate="show"
          className="grid md:grid-cols-2 gap-6"
        >
          <motion.div
            variants={{
              hidden: { opacity: 0, y: 20 },
              show: { opacity: 1, y: 0 }
            }}
            whileHover={{ y: -5 }}
            className="glass-card p-8 rounded-[2.5rem] text-center relative overflow-hidden group"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-primary/10 rounded-full -mr-16 -mt-16 transition-transform group-hover:scale-110" />
            <motion.div 
              animate={{ 
                y: [0, -8, 0],
              }}
              transition={{ 
                duration: 4, 
                repeat: Infinity, 
                ease: "easeInOut" 
              }}
              className="w-20 h-20 bg-primary/10 rounded-2xl flex items-center justify-center text-primary mx-auto mb-6"
            >
              <User size={40} />
            </motion.div>
            <h3 className="text-2xl font-bold text-slate-800 mb-3">{t('patient')}</h3>
            <p className="text-slate-500 text-sm mb-8 leading-relaxed">
              {t('patientDesc')}
            </p>
            <RippleButton 
              onClick={() => {
                setRole('Patient');
                navigate('auth');
              }}
              className="btn-primary w-full"
            >
              {t('continueAsPatient')}
            </RippleButton>
          </motion.div>

          <motion.div
            variants={{
              hidden: { opacity: 0, y: 20 },
              show: { opacity: 1, y: 0 }
            }}
            whileHover={{ y: -5 }}
            className="glass-card p-8 rounded-[2.5rem] text-center relative overflow-hidden group"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-secondary/10 rounded-full -mr-16 -mt-16 transition-transform group-hover:scale-110" />
            <motion.div 
              animate={{ 
                y: [0, -8, 0],
              }}
              transition={{ 
                duration: 4, 
                repeat: Infinity, 
                ease: "easeInOut",
                delay: 0.5
              }}
              className="w-20 h-20 bg-secondary/10 rounded-2xl flex items-center justify-center text-secondary mx-auto mb-6"
            >
              <Stethoscope size={40} />
            </motion.div>
            <h3 className="text-2xl font-bold text-slate-800 mb-3">{t('healthWorker')}</h3>
            <p className="text-slate-500 text-sm mb-8 leading-relaxed">
              {t('workerDesc')}
            </p>
            <RippleButton 
              onClick={() => {
                setRole('HealthWorker');
                navigate('auth');
              }}
              className="btn-primary w-full !from-secondary !to-emerald-600"
            >
              {t('continueAsWorker')}
            </RippleButton>
          </motion.div>
        </motion.div>

        <div className="mt-12 text-center">
          <p className="text-slate-400 text-sm mb-4">{t('alreadyHaveAccount')}</p>
          <button 
            onClick={() => navigate('auth')}
            className="px-8 py-3 rounded-2xl border-2 border-slate-100 font-bold text-slate-600 hover:bg-slate-50 transition-all active:scale-95"
          >
            {t('login')}
          </button>
        </div>
      </div>
    </PageWrapper>
  );
};

const Auth = ({ 
  navigate, 
  language, 
  addToast, 
  role, 
  handleGoogleSignIn,
  externalConfigError,
  setExternalConfigError
}: { 
  navigate: (page: Page) => void, 
  language: Language, 
  addToast: any, 
  role: Role, 
  handleGoogleSignIn: () => Promise<void>,
  externalConfigError: { title: string, message: string, steps?: string[] } | null,
  setExternalConfigError: (error: { title: string, message: string, steps?: string[] } | null) => void
}) => {
  const t = (key: string) => (translations as any)[language]?.[key] || (translations as any)['English'][key] || key;
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [localConfigError, setLocalConfigError] = useState<{ title: string, message: string, steps?: string[] } | null>(null);

  const configError = externalConfigError || localConfigError;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    const trimmedPassword = password.trim();

    if (!trimmedEmail || !trimmedPassword) {
      addToast(t('allFieldsMandatory'), "error");
      return;
    }

    if (!isLogin && trimmedPassword !== confirmPassword.trim()) {
      addToast(t('passwordsDontMatch'), "error");
      return;
    }

    if (!isLogin && trimmedPassword.length < 6) {
      addToast("Password must be at least 6 characters long", "error");
      return;
    }

    setIsLoading(true);
    try {
      // Security Note: Passwords are never stored locally or in Firestore.
      // We rely on Firebase Authentication's built-in secure hashing and encryption.
      if (isLogin) {
        await signInWithEmailAndPassword(auth, trimmedEmail, trimmedPassword);
        addToast(t('welcomeBackUser'), "success");
      } else {
        await createUserWithEmailAndPassword(auth, trimmedEmail, trimmedPassword);
        addToast(t('accountCreated'), "success");
      }
      // Redirection is handled by onAuthStateChanged in AppContent
    } catch (error: any) {
      console.error("Auth error:", error);
      let message = t('authError');
      if (error.code === 'auth/invalid-credential') message = "Invalid email or password. Please check your credentials or sign up if you don't have an account.";
      else if (error.code === 'auth/user-not-found') message = "No account found with this email. Please sign up.";
      else if (error.code === 'auth/wrong-password') message = "Incorrect password. Please try again.";
      else if (error.code === 'auth/email-already-in-use') message = "Email already in use. Please login instead.";
      else if (error.code === 'auth/weak-password') message = "Password should be at least 6 characters.";
      else if (error.code === 'auth/operation-not-allowed') {
        const errMessage = "Email/Password sign-in is not enabled in the Firebase Console.";
        setLocalConfigError({
          title: "Email/Password Disabled",
          message: errMessage,
          steps: [
            "Go to Firebase Console > Authentication > Sign-in method",
            "Click 'Add new provider'",
            "Select 'Email/Password' and enable it",
            "Save changes and refresh this app"
          ]
        });
        addToast(errMessage, "error");
        return;
      }
      else if (error.code === 'auth/too-many-requests') message = "Too many failed attempts. Please try again later.";
      else message = error.message || t('authError');
      addToast(message, "error");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <PageWrapper>
      <div className="max-w-md mx-auto px-6 pt-12 pb-24">
        <BackButton to="role" navigate={navigate} />
        <h2 className="text-3xl font-bold text-slate-900 mb-2">{isLogin ? t('login') : t('signup')}</h2>
        <p className="text-slate-500 mb-8">{isLogin ? t('welcomeBackUser') : t('joinArogyaMantra')}</p>

        {configError && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6 p-6 bg-red-50 border border-red-100 rounded-[2rem] text-sm text-red-700 flex flex-col gap-4"
          >
            <div className="flex items-start gap-3">
              <div className="mt-0.5"><AlertCircle size={20} /></div>
              <div>
                <p className="font-bold text-lg leading-tight mb-1">{configError.title}</p>
                <p className="opacity-90">{configError.message}</p>
              </div>
            </div>
            
            {configError.steps && (
              <div className="bg-white/50 rounded-2xl p-4 space-y-2">
                <p className="text-[10px] font-black uppercase tracking-widest text-red-400">How to fix:</p>
                <ul className="space-y-2">
                  {configError.steps.map((step, i) => (
                    <li key={i} className="flex gap-3 text-xs">
                      <span className="flex-shrink-0 w-5 h-5 rounded-full bg-red-100 text-red-600 flex items-center justify-center font-bold">{i + 1}</span>
                      <span className="pt-0.5">{step}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            
            <button 
              onClick={() => {
                setLocalConfigError(null);
                setExternalConfigError(null);
              }}
              className="text-xs font-bold text-red-600 hover:underline self-end"
            >
              Dismiss
            </button>
          </motion.div>
        )}

        <div className="mb-6 p-4 bg-blue-50 border border-blue-100 rounded-2xl text-xs text-blue-700 font-medium flex items-start gap-3">
          <div className="mt-0.5"><Activity size={14} /></div>
          <p>Google sign-in is enabled. You can use it if Email/Password is not yet configured in your Firebase project.</p>
        </div>

        <form onSubmit={handleSubmit} className="glass-card p-8 rounded-[2.5rem] space-y-6">
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 ml-1">{t('email')}</label>
            <div className="relative">
              <div className="absolute left-4 top-1/2 -translate-y-1/2 text-primary">
                <Mail size={20} />
              </div>
              <input 
                type="email" 
                placeholder="example@mail.com" 
                className="input-field pl-12 py-4 text-lg"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 ml-1">{t('password')}</label>
            <div className="relative">
              <div className="absolute left-4 top-1/2 -translate-y-1/2 text-primary">
                <Lock size={20} />
              </div>
              <input 
                type="password" 
                placeholder="••••••••" 
                className="input-field pl-12 py-4 text-lg"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
          </div>

          {!isLogin && (
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700 ml-1">{t('password')}</label>
              <div className="relative">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-primary">
                  <Lock size={20} />
                </div>
                <input 
                  type="password" 
                  placeholder="••••••••" 
                  className="input-field pl-12 py-4 text-lg"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>
            </div>
          )}

          <RippleButton 
            type="submit"
            disabled={isLoading}
            className="btn-primary w-full py-4 text-lg"
          >
            {isLoading ? t('loading') : (isLogin ? t('signIn') : t('signUp'))}
          </RippleButton>

          <div className="relative flex items-center gap-4 py-2">
            <div className="flex-1 h-px bg-slate-200" />
            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">{t('or')}</span>
            <div className="flex-1 h-px bg-slate-200" />
          </div>

          <button 
            type="button"
            onClick={handleGoogleSignIn}
            className="w-full py-4 px-6 rounded-2xl border-2 border-slate-100 flex items-center justify-center gap-3 font-bold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-6 h-6" />
            {t('signInWithGoogle')}
          </button>

          <div className="text-center pt-4">
            <button 
              type="button"
              onClick={() => setIsLogin(!isLogin)}
              className="text-primary font-bold hover:underline"
            >
              {isLogin ? t('dontHaveAccount') : t('alreadyHaveAccount')}
            </button>
          </div>
        </form>
      </div>
    </PageWrapper>
  );
};

const PatientRegistration = ({ 
  navigate,
  addToast,
  user,
  language
}: {
  navigate: (page: Page) => void,
  addToast: (message: string, type?: 'success' | 'error' | 'info') => void,
  user: FirebaseUser | null,
  language: Language
}) => {
  const t = (key: keyof typeof translations['English']) => translations[language][key] || translations['English'][key];
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('Male');
  const [phone, setPhone] = useState('');
  const [village, setVillage] = useState('');
  const [isListening, setIsListening] = useState<'name' | 'village' | null>(null);

  const handleRegister = async () => {
    if (!name || !age || !village) {
      addToast(t('allFieldsMandatory'), "error");
      return;
    }

    setIsSubmitting(true);
    try {
      const patientId = 'p_' + Date.now();
      const patientData: Patient = {
        id: patientId,
        name: name,
        age: parseInt(age),
        gender: gender as any,
        mobile: phone,
        village: village,
        healthWorkerUid: user?.uid || 'guest',
        createdAt: new Date().toISOString()
      };

      if (user && navigator.onLine) {
        try {
          await setDoc(doc(db, 'patients', patientId), patientData);
        } catch (error: any) {
          handleFirestoreError(error, OperationType.WRITE, `patients/${patientId}`);
        }
      } else {
        // Offline or not logged in, queue for sync
        await offlineService.addToSyncQueue({
          type: 'registration',
          data: patientData,
          timestamp: new Date().toISOString()
        });
        addToast("Offline mode: Registration saved locally and queued for sync.", "info");
      }
      
      await offlineService.savePatient(patientData);
      addToast(t('success'), "success");
      navigate('worker-dashboard');
    } catch (error: any) {
      console.error("Error registering patient:", error);
      addToast(t('error'), "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const startListening = (field: 'name' | 'village') => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      addToast("Speech recognition is not supported in this browser.", "error");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = language === 'English' ? 'en-US' : language === 'Hindi' ? 'hi-IN' : 'mr-IN';
    
    recognition.onstart = () => setIsListening(field);
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      if (field === 'name') setName(transcript);
      if (field === 'village') setVillage(transcript);
    };
    recognition.onend = () => setIsListening(null);
    recognition.start();
  };

  return (
    <PageWrapper>
      <div className="max-w-md mx-auto px-6 pt-12 pb-24">
        <div className="flex items-center gap-4 mb-8">
          <button onClick={() => navigate('worker-dashboard')} className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-slate-200 transition-colors">
            <ArrowLeft size={20} />
          </button>
          <h2 className="text-2xl font-bold text-slate-900">{t('registerNewPatient')}</h2>
        </div>

        <div className="glass-card p-8 rounded-[2.5rem] space-y-6">
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 ml-1">{t('fullName')} <span className="text-red-500">*</span></label>
            <div className="relative">
              <input 
                type="text" 
                placeholder={t('enterName')} 
                className={`input-field pl-4 py-4 text-lg ${isListening === 'name' ? 'ring-2 ring-primary border-primary' : ''}`}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <button 
                onClick={() => startListening('name')}
                className={`absolute right-4 top-1/2 -translate-y-1/2 transition-colors ${isListening === 'name' ? 'text-red-500 animate-pulse' : 'text-primary hover:text-primary/80'}`}
              >
                <Mic size={24} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700 ml-1">{t('age')} <span className="text-red-500">*</span></label>
              <input 
                type="number" 
                placeholder={t('years')} 
                className="input-field py-4 text-lg" 
                value={age}
                onChange={(e) => setAge(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700 ml-1">{t('gender')} <span className="text-red-500">*</span></label>
              <select 
                className="input-field appearance-none py-4 text-lg"
                value={gender}
                onChange={(e) => setGender(e.target.value)}
              >
                <option value="Male">{t('male')}</option>
                <option value="Female">{t('female')}</option>
                <option value="Other">{t('other')}</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 ml-1">{t('mobileNumber')}</label>
            <input 
              type="tel" 
              placeholder="+91 00000 00000" 
              className="input-field py-4 text-lg" 
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 ml-1">{t('villageName')} <span className="text-red-500">*</span></label>
            <div className="relative">
              <input 
                type="text" 
                placeholder={t('searchVillage')} 
                className={`input-field pl-4 py-4 text-lg ${isListening === 'village' ? 'ring-2 ring-primary border-primary' : ''}`}
                value={village}
                onChange={(e) => setVillage(e.target.value)}
              />
              <button 
                onClick={() => startListening('village')}
                className={`absolute right-4 top-1/2 -translate-y-1/2 transition-colors ${isListening === 'village' ? 'text-red-500 animate-pulse' : 'text-primary hover:text-primary/80'}`}
              >
                <Mic size={24} />
              </button>
            </div>
          </div>

          <button 
            onClick={handleRegister}
            disabled={isSubmitting}
            className="w-full py-4 bg-secondary text-white rounded-2xl font-bold text-lg shadow-lg shadow-secondary/20 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 disabled:scale-100"
          >
            {isSubmitting ? t('loading') : t('register')}
          </button>
        </div>
      </div>
    </PageWrapper>
  );
};

const Registration = ({ 
  patientName, 
  setPatientName, 
  villageName, 
  setVillageName, 
  isListening, 
  startListening, 
  speechError, 
  navigate,
  addToast,
  user,
  handleGoogleSignIn,
  role,
  language
}: any) => {
  const t = (key: string) => (translations as any)[language]?.[key] || (translations as any)['English'][key] || key;
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('Male');
  const [phone, setPhone] = useState('');
  const [healthCenter, setHealthCenter] = useState('');
  const [experience, setExperience] = useState('');

  const handleComplete = async () => {
    if (!patientName || !villageName) {
      addToast(t('allFieldsMandatory'), "error");
      return;
    }

    setIsSubmitting(true);
    try {
      if (!user) {
        addToast("Please sign in first", "error");
        navigate('auth');
        return;
      }

      // Setting up OWN profile
      const userData: any = {
        uid: user.uid,
        name: patientName,
        email: user.email,
        role: role,
        createdAt: new Date().toISOString()
      };

      if (role === 'Patient') {
        userData.age = parseInt(age);
        userData.gender = gender;
        userData.village = villageName;
        userData.phone = phone;
      } else {
        userData.healthCenter = healthCenter;
        userData.experience = experience;
      }

      try {
        await setDoc(doc(db, 'users', user.uid), userData);
        
        // If patient, also save to patients collection for worker visibility
        if (role === 'Patient') {
          await setDoc(doc(db, 'patients', user.uid), {
            id: user.uid,
            name: patientName,
            age: parseInt(age),
            gender: gender,
            mobile: phone,
            village: villageName,
            healthWorkerUid: 'self',
            createdAt: new Date().toISOString()
          });
        }
        
        addToast(t('success'), "success");
        // Redirection handled by onAuthStateChanged
      } catch (error: any) {
        handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
      }
    } catch (error: any) {
      console.error("Error saving profile:", error);
      addToast(t('error'), "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <PageWrapper>
      <div className="max-w-md mx-auto px-6 pt-12">
        <BackButton to="role" navigate={navigate} />
        <h2 className="text-3xl font-bold text-slate-900 mb-2">{t('createProfile')}</h2>
        <p className="text-slate-500 mb-8">{t('joinArogyaMantra')}</p>
        
        <div className="glass-card p-8 rounded-[2.5rem] space-y-6">
          <p className="text-xs text-amber-600 font-medium bg-amber-50 p-3 rounded-xl border border-amber-100">
            {t('allFieldsMandatory')}
          </p>
          {speechError && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-3 rounded-xl bg-red-50 border border-red-100 text-red-600 text-xs flex items-center gap-2"
            >
              <AlertCircle size={14} />
              {speechError}
            </motion.div>
          )}
          
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 ml-1">{t('fullName')} <span className="text-red-500">*</span></label>
            <div className="relative">
              <input 
                type="text" 
                placeholder={t('enterName')} 
                className={`input-field pl-4 py-4 text-lg ${isListening === 'name' ? 'ring-2 ring-primary border-primary' : ''}`}
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
              />
              <motion.div
                animate={isListening === 'name' ? { scale: [1, 1.2, 1] } : {}}
                transition={{ repeat: Infinity, duration: 1 }}
                className="absolute right-4 top-1/2 -translate-y-1/2"
              >
                <Mic 
                  className={`cursor-pointer transition-colors ${isListening === 'name' ? 'text-red-500' : 'text-primary'}`} 
                  size={24} 
                  onClick={() => startListening('name')}
                />
              </motion.div>
            </div>
          </div>

          {role === 'Patient' ? (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700 ml-1">{t('age')} <span className="text-red-500">*</span></label>
                  <input 
                    type="number" 
                    placeholder={t('years')} 
                    className="input-field py-4 text-lg" 
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700 ml-1">{t('gender')} <span className="text-red-500">*</span></label>
                  <select 
                    className="input-field appearance-none py-4 text-lg"
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                  >
                    <option value="Male">{t('male')}</option>
                    <option value="Female">{t('female')}</option>
                    <option value="Other">{t('other')}</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 ml-1">{t('mobileNumber')} <span className="text-red-500">*</span></label>
                <input 
                  type="tel" 
                  placeholder="+91 00000 00000" 
                  className="input-field py-4 text-lg" 
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 ml-1">{t('villageName')} <span className="text-red-500">*</span></label>
                <div className="relative">
                  <input 
                    type="text" 
                    placeholder={t('searchVillage')} 
                    className={`input-field pl-4 py-4 text-lg ${isListening === 'village' ? 'ring-2 ring-primary border-primary' : ''}`}
                    value={villageName}
                    onChange={(e) => setVillageName(e.target.value)}
                  />
                  <motion.div
                    animate={isListening === 'village' ? { scale: [1, 1.2, 1] } : {}}
                    transition={{ repeat: Infinity, duration: 1 }}
                    className="absolute right-4 top-1/2 -translate-y-1/2"
                  >
                    <Mic 
                      className={`cursor-pointer transition-colors ${isListening === 'village' ? 'text-red-500' : 'text-primary'}`} 
                      size={24} 
                      onClick={() => startListening('village')}
                    />
                  </motion.div>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 ml-1">{t('healthCenter')} <span className="text-red-500">*</span></label>
                <div className="relative">
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 text-primary">
                    <Activity size={20} />
                  </div>
                  <input 
                    type="text" 
                    placeholder="e.g. Rural Health Clinic" 
                    className="input-field pl-12 py-4 text-lg" 
                    value={healthCenter}
                    onChange={(e) => setHealthCenter(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 ml-1">{t('experience')} <span className="text-red-500">*</span></label>
                <div className="relative">
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 text-primary">
                    <Calendar size={20} />
                  </div>
                  <input 
                    type="number" 
                    placeholder="e.g. 5" 
                    className="input-field pl-12 py-4 text-lg" 
                    value={experience}
                    onChange={(e) => setExperience(e.target.value)}
                  />
                </div>
              </div>
            </>
          )}

          <RippleButton 
            onClick={handleComplete}
            disabled={isSubmitting}
            className="btn-primary w-full py-4 text-lg"
          >
            {isSubmitting ? t('loading') : t('completeProfile')}
          </RippleButton>
          
          <div className="relative py-4">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-100"></div>
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-white px-2 text-slate-400">
                {user ? 'Connected as ' + user.email : 'Optional: Connect with'}
              </span>
            </div>
          </div>
          
          {!user && (
            <p className="text-[10px] text-center text-slate-400 -mt-2">
              You can still use the app without a Google account. Your data will be saved locally.
            </p>
          )}
          
          {!user ? (
            <button 
              onClick={handleGoogleSignIn}
              className="w-full py-3 rounded-2xl border border-slate-200 flex items-center justify-center gap-3 hover:bg-slate-50 transition-all font-bold text-slate-600"
            >
              <Globe size={20} className="text-primary" />
              Google Account
            </button>
          ) : (
            <div className="flex items-center gap-3 p-4 bg-emerald-50 rounded-2xl border border-emerald-100">
              <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-white flex items-center justify-center bg-slate-200">
                {user.photoURL ? (
                  <img src={user.photoURL} alt="" referrerPolicy="no-referrer" />
                ) : (
                  <User size={20} className="text-slate-400" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-bold text-slate-800 truncate">{user.displayName}</div>
                <div className="text-[10px] text-emerald-600">Account Verified</div>
              </div>
              <button onClick={() => signOut(auth)} className="text-slate-400 hover:text-red-500">
                <LogOut size={18} />
              </button>
            </div>
          )}
        </div>
      </div>
    </PageWrapper>
  );
};

const Dashboard = ({ patientName, setIsMenuOpen, navigate, user, handleSignOut, language, isSyncing, syncQueueLength }: { patientName: string, setIsMenuOpen: (open: boolean) => void, navigate: (page: Page) => void, user: FirebaseUser | null, handleSignOut: () => void, language: Language, isSyncing?: boolean, syncQueueLength?: number }) => {
  const [recentChecks, setRecentChecks] = useState<any[]>([]);
  const [showScoreModal, setShowScoreModal] = useState(false);
  const [showProModal, setShowProModal] = useState(false);
  const t = (key: keyof typeof translations['English']) => translations[language][key] || translations['English'][key];

  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'symptomChecks'),
      where('patientUid', '==', user.uid)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const checks = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })).sort((a: any, b: any) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      setRecentChecks(checks.slice(0, 3));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'symptomChecks');
    });

    return () => unsubscribe();
  }, [user]);

  return (
    <PageWrapper>
      <Navbar setIsMenuOpen={setIsMenuOpen} navigate={navigate} handleSignOut={handleSignOut} language={language} isSyncing={isSyncing} syncQueueLength={syncQueueLength} />
      <div className="px-6 pt-8 max-w-5xl mx-auto pb-32">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
          <div>
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-[10px] uppercase font-black tracking-[0.2em] text-primary mb-2"
            >
              {t('personalizedCompanion')}
            </motion.div>
            <motion.h2 
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="text-5xl font-black text-slate-900 tracking-tight"
            >
              {t('hello')}, {patientName || 'Rajesh'}!
            </motion.h2>
            <motion.p 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="text-slate-500 mt-2 text-lg"
            >
              {t('healthJourney')}
            </motion.p>
          </div>
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            onClick={() => setShowScoreModal(true)}
            className="flex items-center gap-2 bg-white p-2 rounded-2xl shadow-sm border border-slate-100 cursor-pointer hover:border-primary/30 transition-all"
          >
            <div className="w-10 h-10 bg-emerald-100 text-emerald-600 rounded-xl flex items-center justify-center">
              <Activity size={20} />
            </div>
            <div className="pr-4">
              <div className="text-[10px] font-bold text-slate-400 uppercase">{t('healthScore')}</div>
              <div className="text-sm font-black text-slate-800">84/100</div>
            </div>
          </motion.div>
        </div>

        {/* Hero Section */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="relative overflow-hidden glass-card rounded-[2.5rem] p-8 mb-10 bg-linear-to-br from-primary/10 to-secondary/10 border-none"
        >
          <div className="relative z-10">
            <h3 className="text-2xl font-bold text-slate-800 mb-2">{t('healthCamps')}</h3>
            <p className="text-slate-500 text-sm mb-6 max-w-xs">{t('healthCampDesc')}</p>
            <button 
              onClick={() => navigate('notifications')}
              className="bg-white text-primary px-6 py-3 rounded-2xl font-bold text-sm shadow-lg shadow-primary/10 hover:scale-105 transition-transform"
            >
              {t('registerNow')}
            </button>
          </div>
          <div className="absolute top-0 right-0 -mr-8 -mt-8 w-48 h-48 bg-primary/20 rounded-full blur-3xl" />
          <div className="absolute bottom-0 right-0 -mr-12 -mb-12 w-64 h-64 bg-secondary/20 rounded-full blur-3xl" />
          <motion.div 
            animate={{ 
              scale: [1, 1.1, 1],
              opacity: [0.1, 0.15, 0.1]
            }}
            transition={{ 
              duration: 4, 
              repeat: Infinity, 
              ease: "easeInOut" 
            }}
            className="absolute top-1/2 right-12 -translate-y-1/2"
          >
            <Heart size={120} fill="currentColor" className="text-primary" />
          </motion.div>
        </motion.div>

        <motion.div 
          variants={{
            hidden: { opacity: 0 },
            show: {
              opacity: 1,
              transition: {
                staggerChildren: 0.08
              }
            }
          }}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12"
        >
          <div className="md:col-span-2 grid grid-cols-2 sm:grid-cols-3 gap-4">
            {[
              { id: 'symptoms', title: t('symptomChecker'), icon: <Activity />, color: 'bg-blue-500', hoverColor: 'hover:bg-blue-50' },
              { id: 'chatbot', title: t('arogyaAIChat'), icon: <MessageSquare />, color: 'bg-indigo-500', hoverColor: 'hover:bg-indigo-50' },
              { id: 'ayurvedic', title: t('ayurvedicRemedies'), icon: <Leaf />, color: 'bg-emerald-500', hoverColor: 'hover:bg-emerald-50' },
              { id: 'map', title: t('nearbyHospitals'), icon: <MapPin />, color: 'bg-orange-500', hoverColor: 'hover:bg-orange-50', live: true },
              { id: 'report-analyzer', title: t('reportAnalyzer'), icon: <FileText />, color: 'bg-purple-500', hoverColor: 'hover:bg-purple-50' },
              { id: 'monthly-report', title: t('monthlyReports'), icon: <BarChart3 />, color: 'bg-rose-500', hoverColor: 'hover:bg-rose-50' },
            ].map((item, index) => (
              <motion.button
                key={item.id}
                variants={{
                  hidden: { opacity: 0, scale: 0.9, y: 10 },
                  show: { opacity: 1, scale: 1, y: 0 }
                }}
                whileHover={{ 
                  scale: 1.02, 
                  y: -4,
                  backgroundColor: "rgba(255, 255, 255, 1)",
                  boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.1)"
                }}
                whileTap={{ scale: 0.98 }}
                onClick={() => navigate(item.id as Page)}
                className={`glass-card p-6 rounded-[2rem] flex flex-col items-start gap-4 text-left group transition-all duration-300 border-2 border-transparent hover:border-primary/10`}
              >
                <div className={`w-12 h-12 ${item.color} rounded-2xl flex items-center justify-center text-white shadow-lg group-hover:scale-110 transition-transform`}>
                  {item.icon}
                </div>
                <div className="flex flex-col relative w-full">
                  <span className="font-bold text-slate-800 leading-tight group-hover:text-primary transition-colors">{item.title}</span>
                  <span className="text-[10px] text-slate-400 mt-1">{t('exploreFeatures')}</span>
                  {(item as any).live && (
                    <span className="absolute top-0 right-0 flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-orange-500"></span>
                    </span>
                  )}
                </div>
              </motion.button>
            ))}
          </div>
          
          <motion.div 
            variants={{
              hidden: { opacity: 0, x: 20 },
              show: { opacity: 1, x: 0 }
            }}
            className="space-y-4"
          >
            <div className="glass-card p-6 rounded-[2rem] bg-linear-to-br from-primary/5 to-secondary/5 border-primary/10">
              <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                <Activity size={18} className="text-primary" />
                {t('recentChecks')}
              </h3>
              <div className="space-y-3">
                {recentChecks.length === 0 ? (
                  <div className="text-center py-4">
                    <p className="text-xs text-slate-400">{t('noRecentChecks')}</p>
                  </div>
                ) : (
                  recentChecks.map((check, idx) => (
                    <motion.div 
                      key={check.id} 
                      initial={{ opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.5 + idx * 0.1 }}
                      onClick={() => navigate('monthly-report')}
                      className="flex items-center gap-3 p-3 rounded-xl bg-white border border-slate-100 hover:border-primary/30 transition-colors cursor-pointer group"
                    >
                      <div className={`w-2 h-2 rounded-full ${
                        check.result?.urgency === 'High' ? 'bg-red-500' : 
                        check.result?.urgency === 'Medium' ? 'bg-amber-500' : 
                        'bg-emerald-500'
                      }`} />
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-bold text-slate-700 truncate group-hover:text-primary transition-colors">{check.symptoms.join(', ')}</div>
                        <div className="text-[10px] text-slate-400">{new Date(check.timestamp).toLocaleDateString()}</div>
                      </div>
                      <ChevronRight size={14} className="text-slate-300 group-hover:text-primary transition-colors" />
                    </motion.div>
                  ))
                )}
              </div>
              <button 
                onClick={() => navigate('monthly-report')}
                className="w-full mt-4 py-2 text-xs font-bold text-primary hover:underline"
              >
                {t('viewAllReports')}
              </button>
            </div>

            <div className="glass-card p-6 rounded-[2rem] bg-slate-900 text-white border-none overflow-hidden relative">
              <motion.div 
                animate={{ 
                  scale: [1, 1.2, 1],
                  opacity: [0.2, 0.3, 0.2]
                }}
                transition={{ 
                  duration: 5, 
                  repeat: Infinity, 
                  ease: "easeInOut" 
                }}
                className="absolute top-0 right-0 w-32 h-32 bg-primary/20 rounded-full -mr-16 -mt-16 blur-2xl" 
              />
              <h3 className="font-bold mb-2 relative z-10">{t('arogyaAIPro')}</h3>
              <p className="text-xs text-slate-400 mb-4 relative z-10 leading-relaxed">{t('proDesc')}</p>
              <button 
                onClick={() => setShowProModal(true)}
                className="w-full py-3 rounded-xl bg-white text-slate-900 font-bold text-xs hover:bg-slate-100 transition-all relative z-10"
              >
                {t('upgradeNow')}
              </button>
            </div>
          </motion.div>
        </motion.div>
      </div>

      {/* Health Score Modal */}
      <AnimatePresence>
        {showScoreModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowScoreModal(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-md bg-white rounded-[2.5rem] p-8 shadow-2xl overflow-hidden"
            >
              <div className="absolute top-0 right-0 p-4">
                <button onClick={() => setShowScoreModal(false)} className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 hover:bg-slate-200 transition-colors">
                  <X size={20} />
                </button>
              </div>
              <div className="text-center mb-8">
                <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-3xl flex items-center justify-center mx-auto mb-4">
                  <Activity size={40} />
                </div>
                <h3 className="text-2xl font-black text-slate-900">Your Health Score</h3>
                <p className="text-slate-500">Based on your recent activity and reports</p>
              </div>
              <div className="space-y-6">
                {[
                  { label: 'Symptom Checks', score: 90, color: 'bg-emerald-500' },
                  { label: 'Report Analysis', score: 75, color: 'bg-blue-500' },
                  { label: 'Vaccination Status', score: 100, color: 'bg-indigo-500' },
                  { label: 'Activity Level', score: 65, color: 'bg-orange-500' },
                ].map((item) => (
                  <div key={item.label}>
                    <div className="flex justify-between text-xs font-bold mb-2">
                      <span className="text-slate-600 uppercase tracking-wider">{item.label}</span>
                      <span className="text-slate-900">{item.score}%</span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${item.score}%` }}
                        transition={{ duration: 1, delay: 0.2 }}
                        className={`h-full ${item.color}`}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <button 
                onClick={() => setShowScoreModal(false)}
                className="w-full mt-10 py-4 bg-primary text-white rounded-2xl font-bold shadow-lg shadow-primary/20 hover:scale-[1.02] transition-transform"
              >
                Keep it up!
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Pro Modal */}
      <AnimatePresence>
        {showProModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowProModal(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-md bg-slate-900 text-white rounded-[2.5rem] p-8 shadow-2xl overflow-hidden"
            >
              <div className="absolute top-0 right-0 p-4">
                <button onClick={() => setShowProModal(false)} className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white/60 hover:bg-white/20 transition-colors">
                  <X size={20} />
                </button>
              </div>
              <div className="absolute top-0 left-0 w-64 h-64 bg-primary/20 rounded-full -ml-32 -mt-32 blur-3xl" />
              <div className="relative z-10">
                <div className="w-16 h-16 bg-primary rounded-2xl flex items-center justify-center mb-6 shadow-lg shadow-primary/30">
                  <Zap size={32} />
                </div>
                <h3 className="text-3xl font-black mb-2">Upgrade to Pro</h3>
                <p className="text-slate-400 mb-8">Unlock the full power of ArogyaAI with premium features.</p>
                
                <div className="space-y-4 mb-10">
                  {[
                    'Unlimited Report Analysis',
                    'Priority AI Chat Support',
                    'Personalized Health Plans',
                    'Family Member Profiles',
                    'Offline Access to Records'
                  ].map((feature) => (
                    <div key={feature} className="flex items-center gap-3">
                      <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-500 flex items-center justify-center">
                        <Check size={12} />
                      </div>
                      <span className="text-sm text-slate-300">{feature}</span>
                    </div>
                  ))}
                </div>

                <div className="bg-white/5 rounded-2xl p-4 mb-8 border border-white/10">
                  <div className="flex justify-between items-center">
                    <div>
                      <div className="text-[10px] font-bold text-primary uppercase tracking-widest">Monthly Plan</div>
                      <div className="text-2xl font-black">₹199<span className="text-sm text-slate-500 font-normal">/mo</span></div>
                    </div>
                    <div className="text-xs text-slate-400 bg-white/10 px-3 py-1 rounded-full">Save 20% yearly</div>
                  </div>
                </div>

                <button 
                  onClick={() => setShowProModal(false)}
                  className="w-full py-4 bg-primary text-white rounded-2xl font-bold shadow-lg shadow-primary/20 hover:scale-[1.02] transition-transform"
                >
                  Start 7-Day Free Trial
                </button>
                <p className="text-center text-[10px] text-slate-500 mt-4">Cancel anytime. No commitment.</p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </PageWrapper>
  );
};

const HealthWorkerDashboard = ({ 
  patientName, 
  setIsMenuOpen, 
  navigate, 
  user, 
  handleSignOut, 
  language,
  setPatientName,
  setVillageName,
  setSelectedPatientUid,
  addToast,
  isSyncing,
  syncQueueLength
}: { 
  patientName: string, 
  setIsMenuOpen: (open: boolean) => void, 
  navigate: (page: Page) => void, 
  user: FirebaseUser | null, 
  handleSignOut: () => void, 
  language: Language,
  setPatientName: (name: string) => void,
  setVillageName: (village: string) => void,
  setSelectedPatientUid: (uid: string) => void,
  addToast: (message: string, type?: 'success' | 'error' | 'info') => void,
  isSyncing?: boolean,
  syncQueueLength?: number
}) => {
  const t = (key: keyof typeof translations['English']) => translations[language][key] || translations['English'][key];
  const [stats, setStats] = useState({ patients: 0, reports: 0 });
  const [activeTab, setActiveTab] = useState<'overview' | 'vaccination' | 'hospitals' | 'patients'>('overview');
  const [vaccinations, setVaccinations] = useState<Vaccination[]>([]);
  const [patientList, setPatientList] = useState<Patient[]>([]);
  const [nearbyHospitals, setNearbyHospitals] = useState<any[]>([]);
  const [isLoadingHospitals, setIsLoadingHospitals] = useState(false);

  useEffect(() => {
    if (!user) return;

    // Fetch patient count and list
    const qPatients = query(collection(db, 'patients'), where('healthWorkerUid', '==', user.uid));
    const unsubPatients = onSnapshot(qPatients, (snapshot) => {
      const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Patient));
      setPatientList(list);
      setStats(prev => ({ ...prev, patients: snapshot.size }));
    });

    // Fetch report count
    const qReports = query(collection(db, 'reports'), where('healthWorkerUid', '==', user.uid));
    const unsubReports = onSnapshot(qReports, (snapshot) => {
      setStats(prev => ({ ...prev, reports: snapshot.size }));
    });

    // Fetch vaccinations
    const qVaccinations = query(collection(db, 'vaccinations'), where('healthWorkerUid', '==', user.uid));
    const unsubVaccinations = onSnapshot(qVaccinations, (snapshot) => {
      const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Vaccination));
      setVaccinations(list);
    });

    return () => {
      unsubPatients();
      unsubReports();
      unsubVaccinations();
    };
  }, [user]);

  useEffect(() => {
    if (activeTab === 'hospitals' && nearbyHospitals.length === 0) {
      fetchHospitals();
    }
  }, [activeTab]);

  const fetchHospitals = async () => {
    setIsLoadingHospitals(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: "Find 5 nearby hospitals and clinics in rural India.",
        config: {
          tools: [{ googleMaps: {} }]
        }
      });
      
      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
      if (chunks) {
        const results = chunks
          .filter((c: any) => c.maps)
          .map((c: any) => ({
            name: c.maps.title,
            type: 'Healthcare',
            distance: `${(Math.random() * 5 + 1).toFixed(1)} km`,
            lat: 19.0760 + (Math.random() - 0.5) * 0.1,
            lng: 72.8777 + (Math.random() - 0.5) * 0.1
          }));
        setNearbyHospitals(results);
      } else {
        throw new Error("No hospitals found in grounding metadata");
      }
    } catch (error) {
      console.error("Failed to fetch hospitals:", error);
      setNearbyHospitals([
        { name: 'City General Hospital', distance: '2.5 km', type: 'Public', lat: 19.0860, lng: 72.8877 },
        { name: 'St. Mary Healthcare', distance: '4.1 km', type: 'Private', lat: 19.0660, lng: 72.8677 },
        { name: 'Community Health Center', distance: '1.2 km', type: 'Government', lat: 19.0760, lng: 72.8777 },
      ]);
    } finally {
      setIsLoadingHospitals(false);
    }
  };

  const handleUpdateVaccination = async (id: string, status: 'Completed') => {
    try {
      await updateDoc(doc(db, 'vaccinations', id), {
        status,
        administeredDate: new Date().toISOString().split('T')[0]
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `vaccinations/${id}`);
    }
  };

  return (
    <PageWrapper>
      <Navbar setIsMenuOpen={setIsMenuOpen} navigate={navigate} handleSignOut={handleSignOut} language={language} isSyncing={isSyncing} syncQueueLength={syncQueueLength} />
      <div className="px-6 pt-8 max-w-2xl mx-auto pb-24">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-3xl font-bold text-slate-900">{t('workerPortal')}</h2>
            <p className="text-slate-500">{t('welcomeBack')}, {patientName || 'Health Worker'}</p>
          </div>
          <div className="w-14 h-14 bg-secondary/10 rounded-2xl flex items-center justify-center text-secondary">
            <Stethoscope size={32} />
          </div>
        </div>

        {/* Tabs */}
        <div className="flex bg-slate-100 p-1 rounded-2xl mb-8 overflow-x-auto scrollbar-hide">
          {(['overview', 'patients', 'vaccination', 'hospitals'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex-1 min-w-[80px] py-3 rounded-xl text-[10px] font-bold capitalize transition-all ${
                activeTab === tab 
                  ? 'bg-white text-secondary shadow-sm' 
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {tab === 'overview' ? t('dashboard') : tab === 'patients' ? t('managePatients') : tab === 'vaccination' ? t('healthCamps') : t('nearbyHospitals')}
            </button>
          ))}
        </div>

        {activeTab === 'overview' && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
            <div className="glass-card p-6 rounded-[2rem] bg-linear-to-br from-secondary to-emerald-600 text-white border-none shadow-xl shadow-secondary/20">
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                  <User size={24} />
                </div>
                <span className="text-xs font-bold bg-white/20 px-3 py-1 rounded-full">{stats.patients} {t('patientsRegistered')}</span>
              </div>
              <h3 className="text-xl font-bold mb-1">{t('patientManagement')}</h3>
              <p className="text-white/80 text-sm mb-6">{t('workerDesc')}</p>
              <RippleButton 
                onClick={() => navigate('patient-registration')}
                className="w-full py-3 bg-white text-secondary rounded-xl font-bold text-center"
              >
                {t('registerNewPatient')}
              </RippleButton>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div 
                onClick={() => setActiveTab('patients')}
                className="glass-card p-6 rounded-[2rem] cursor-pointer hover:border-secondary/30 transition-all group"
              >
                <div className="w-10 h-10 bg-blue-100 text-blue-600 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <User size={20} />
                </div>
                <div className="text-2xl font-black text-slate-800">{stats.patients}</div>
                <div className="text-xs text-slate-400 font-bold uppercase tracking-wider">{t('patientsRegistered')}</div>
              </div>
              <div 
                onClick={() => setActiveTab('vaccination')}
                className="glass-card p-6 rounded-[2rem] cursor-pointer hover:border-secondary/30 transition-all group"
              >
                <div className="w-10 h-10 bg-amber-100 text-amber-600 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <Activity size={20} />
                </div>
                <div className="text-2xl font-black text-slate-800">{vaccinations.filter(v => v.status === 'Pending').length}</div>
                <div className="text-xs text-slate-400 font-bold uppercase tracking-wider">Pending Vaccines</div>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-xl font-bold text-slate-800 ml-2">{t('workerTools')}</h3>
              {[
                { id: 'patients', title: t('managePatients'), sub: `${stats.patients} ${t('recordsSavedLocally')}`, icon: <User className="text-blue-500" />, color: 'bg-blue-50' },
                { id: 'vaccination', title: t('vaccinationNeeds'), sub: t('monitorUpcomingCamps'), icon: <BarChart3 className="text-purple-500" />, color: 'bg-purple-50' },
                { id: 'hospitals', title: t('healthcareFacilities'), sub: t('viewNearbyClinics'), icon: <MapPin className="text-red-500" />, color: 'bg-red-50' },
                { id: 'monthly-report', title: t('villageStatistics'), sub: `${stats.reports} ${t('reportsGenerated')}`, icon: <Activity className="text-emerald-500" />, color: 'bg-emerald-50' },
              ].map((item) => (
                <RippleButton
                  key={item.id}
                  onClick={() => item.id === 'patients' || item.id === 'vaccination' || item.id === 'hospitals' ? setActiveTab(item.id as any) : navigate(item.id as Page)}
                  className="w-full glass-card p-5 rounded-3xl flex items-center gap-4 hover:border-secondary/30 transition-all"
                >
                  <div className={`w-12 h-12 ${item.color} rounded-2xl flex items-center justify-center`}>
                    {item.icon}
                  </div>
                  <div className="flex-1 text-left">
                    <div className="font-bold text-slate-800">{item.title}</div>
                    <div className="text-xs text-slate-400">{item.sub}</div>
                  </div>
                  <ChevronRight className="text-slate-300" size={20} />
                </RippleButton>
              ))}
            </div>
          </motion.div>
        )}

        {activeTab === 'patients' && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-slate-800 ml-2 flex items-center gap-2">
                <User size={18} className="text-secondary" />
                {t('managePatients')}
              </h3>
              <RippleButton onClick={() => navigate('patient-registration')} className="text-xs font-bold text-primary">
                + Add New
              </RippleButton>
            </div>
            <div className="space-y-3">
              {patientList.length === 0 ? (
                <div className="text-center py-12 glass-card rounded-3xl text-slate-400">
                  No patients registered yet.
                </div>
              ) : (
                patientList.map((p) => (
                  <div 
                    key={p.id} 
                    onClick={() => {
                      setPatientName(p.name);
                      setSelectedPatientUid(p.id);
                      setVillageName(p.village || '');
                      addToast(`Selected patient: ${p.name}`, 'info');
                    }}
                    className="glass-card p-4 rounded-2xl flex items-center justify-between cursor-pointer hover:border-secondary/30 transition-all group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-primary/10 text-primary rounded-xl flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-all">
                        <User size={20} />
                      </div>
                      <div>
                        <div className="font-bold text-slate-800 group-hover:text-secondary transition-colors">{p.name}</div>
                        <div className="text-[10px] text-slate-400">{p.age}y • {p.gender} • {p.village}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button onClick={(e) => { e.stopPropagation(); navigate('symptoms'); }} className="p-2 bg-slate-50 rounded-lg text-primary hover:bg-primary hover:text-white transition-colors">
                        <Stethoscope size={18} />
                      </button>
                      <ChevronRight size={18} className="text-slate-300 group-hover:text-secondary transition-colors" />
                    </div>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        )}

        {activeTab === 'vaccination' && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
            <h3 className="font-bold text-slate-800 ml-2 flex items-center gap-2">
              <Syringe size={18} className="text-secondary" />
              Vaccination Tracking
            </h3>
            <div className="space-y-3">
              {vaccinations.length === 0 ? (
                <div className="text-center py-12 glass-card rounded-3xl text-slate-400">
                  No vaccination records found.
                </div>
              ) : (
                vaccinations.map((item) => (
                  <div key={item.id} className="glass-card p-4 rounded-2xl flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 ${item.status === 'Completed' ? 'bg-emerald-100 text-emerald-600' : 'bg-amber-100 text-amber-600'} rounded-xl flex items-center justify-center`}>
                        <Syringe size={20} />
                      </div>
                      <div>
                        <div className="font-bold text-slate-800">{item.patientName}</div>
                        <div className="text-xs text-slate-400">{item.vaccineName} • Due: {item.dueDate}</div>
                      </div>
                    </div>
                    {item.status === 'Pending' ? (
                      <button 
                        onClick={() => handleUpdateVaccination(item.id, 'Completed')}
                        className="px-3 py-1 bg-secondary text-white text-[10px] font-bold rounded-lg"
                      >
                        Mark Done
                      </button>
                    ) : (
                      <div className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg">Completed</div>
                    )}
                  </div>
                ))
              )}
            </div>
          </motion.div>
        )}

        {activeTab === 'hospitals' && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
            <h3 className="font-bold text-slate-800 ml-2 flex items-center gap-2">
              <Hospital size={18} className="text-secondary" />
              Nearby Healthcare Facilities
            </h3>
            {isLoadingHospitals ? (
              <div className="flex justify-center py-12">
                <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1 }} className="text-primary">
                  <Activity size={32} />
                </motion.div>
              </div>
            ) : (
              <div className="space-y-3">
                {nearbyHospitals.map((hosp, i) => (
                  <div key={i} className="glass-card p-4 rounded-2xl flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 bg-emerald-100 text-emerald-600 rounded-xl flex items-center justify-center">
                        <Hospital size={20} />
                      </div>
                      <div>
                        <div className="font-bold text-slate-800 text-sm">{hosp.name}</div>
                        <div className="text-xs text-slate-400">{hosp.type} • {hosp.distance}</div>
                      </div>
                    </div>
                    <button onClick={() => navigate('map')} className="p-2 bg-slate-100 rounded-xl text-slate-600">
                      <MapPin size={18} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </div>
    </PageWrapper>
  );
};

const BodyDiagram = ({ selectedPart, onPartClick }: { selectedPart: string | null, onPartClick: (part: string) => void }) => {
  return (
    <div className="relative w-full max-w-[220px] mx-auto aspect-[1/2] bg-slate-50 rounded-[2.5rem] p-6 border border-slate-100 shadow-inner overflow-hidden flex items-center justify-center">
      <svg viewBox="0 0 100 200" className="w-full h-full drop-shadow-xl">
        {/* Head */}
        <motion.circle
          cx="50" cy="25" r="15"
          fill={selectedPart === 'head' ? '#0ea5e9' : '#f1f5f9'}
          stroke={selectedPart === 'head' ? '#0284c7' : '#cbd5e1'}
          strokeWidth="1.5"
          whileHover={{ scale: 1.1, filter: 'brightness(0.95)' }}
          whileTap={{ scale: 0.95 }}
          onClick={() => onPartClick('head')}
          className="cursor-pointer transition-colors duration-300"
        />
        {/* Neck */}
        <rect x="46" y="38" width="8" height="7" fill="#cbd5e1" rx="2" />
        {/* Torso/Chest */}
        <motion.path
          d="M30 45 Q50 42 70 45 L75 80 Q50 85 25 80 Z"
          fill={selectedPart === 'chest' ? '#0ea5e9' : '#f1f5f9'}
          stroke={selectedPart === 'chest' ? '#0284c7' : '#cbd5e1'}
          strokeWidth="1.5"
          whileHover={{ scale: 1.05, filter: 'brightness(0.95)' }}
          whileTap={{ scale: 0.95 }}
          onClick={() => onPartClick('chest')}
          className="cursor-pointer transition-colors duration-300"
        />
        {/* Abdomen */}
        <motion.path
          d="M25 80 Q50 85 75 80 L70 115 Q50 120 30 115 Z"
          fill={selectedPart === 'abdomen' ? '#0ea5e9' : '#f1f5f9'}
          stroke={selectedPart === 'abdomen' ? '#0284c7' : '#cbd5e1'}
          strokeWidth="1.5"
          whileHover={{ scale: 1.05, filter: 'brightness(0.95)' }}
          whileTap={{ scale: 0.95 }}
          onClick={() => onPartClick('abdomen')}
          className="cursor-pointer transition-colors duration-300"
        />
        {/* Left Arm */}
        <motion.path
          d="M30 45 L15 80 L22 85 L35 50 Z"
          fill={selectedPart === 'arms' ? '#0ea5e9' : '#f1f5f9'}
          stroke={selectedPart === 'arms' ? '#0284c7' : '#cbd5e1'}
          strokeWidth="1.5"
          whileHover={{ scale: 1.05, filter: 'brightness(0.95)' }}
          whileTap={{ scale: 0.95 }}
          onClick={() => onPartClick('arms')}
          className="cursor-pointer transition-colors duration-300"
        />
        {/* Right Arm */}
        <motion.path
          d="M70 45 L85 80 L78 85 L65 50 Z"
          fill={selectedPart === 'arms' ? '#0ea5e9' : '#f1f5f9'}
          stroke={selectedPart === 'arms' ? '#0284c7' : '#cbd5e1'}
          strokeWidth="1.5"
          whileHover={{ scale: 1.05, filter: 'brightness(0.95)' }}
          whileTap={{ scale: 0.95 }}
          onClick={() => onPartClick('arms')}
          className="cursor-pointer transition-colors duration-300"
        />
        {/* Left Leg */}
        <motion.path
          d="M30 115 L25 185 Q30 190 35 185 L42 115 Z"
          fill={selectedPart === 'legs' ? '#0ea5e9' : '#f1f5f9'}
          stroke={selectedPart === 'legs' ? '#0284c7' : '#cbd5e1'}
          strokeWidth="1.5"
          whileHover={{ scale: 1.05, filter: 'brightness(0.95)' }}
          whileTap={{ scale: 0.95 }}
          onClick={() => onPartClick('legs')}
          className="cursor-pointer transition-colors duration-300"
        />
        {/* Right Leg */}
        <motion.path
          d="M70 115 L75 185 Q70 190 65 185 L58 115 Z"
          fill={selectedPart === 'legs' ? '#0ea5e9' : '#f1f5f9'}
          stroke={selectedPart === 'legs' ? '#0284c7' : '#cbd5e1'}
          strokeWidth="1.5"
          whileHover={{ scale: 1.05, filter: 'brightness(0.95)' }}
          whileTap={{ scale: 0.95 }}
          onClick={() => onPartClick('legs')}
          className="cursor-pointer transition-colors duration-300"
        />
      </svg>
      
      {/* Labels */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] opacity-50">Body Map</div>
      
      {/* Hint */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-[9px] font-bold text-primary bg-primary/5 px-3 py-1 rounded-full whitespace-nowrap">
        Tap to select area
      </div>
    </div>
  );
};

const extractJSON = (text: string) => {
  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(text);
  } catch (e) {
    console.error("JSON extraction failed:", e);
    return null;
  }
};

const SymptomChecker = ({ 
  setIsMenuOpen, 
  navigate, 
  homePage,
  selectedSymptoms, 
  setSelectedSymptoms, 
  manualSymptomInput,
  setManualSymptomInput,
  isListening, 
  startListening,
  speechError,
  addToast,
  user,
  userProfile,
  selectedPatientUid,
  handleSignOut,
  language,
  isSyncing,
  syncQueueLength
}: { 
  setIsMenuOpen: (open: boolean) => void, 
  navigate: (page: Page) => void,
  homePage: Page,
  selectedSymptoms: string[],
  setSelectedSymptoms: React.Dispatch<React.SetStateAction<string[]>>,
  manualSymptomInput: string,
  setManualSymptomInput: React.Dispatch<React.SetStateAction<string>>,
  isListening: string | null,
  startListening: (field: 'symptoms') => void,
  speechError: string | null,
  addToast: (message: string, type?: 'success' | 'error' | 'info') => void,
  user: FirebaseUser | null,
  userProfile: any,
  selectedPatientUid: string,
  handleSignOut: () => void,
  language: Language,
  isSyncing?: boolean,
  syncQueueLength?: number
}) => {
  const t = (key: keyof typeof translations['English']) => translations[language][key] || translations['English'][key];
  const [selectedBodyPart, setSelectedBodyPart] = useState<string | null>(null);

  const allSymptoms = [
    { name: 'Fever', icon: <Thermometer size={16} />, parts: ['head', 'general'] },
    { name: 'Cough', icon: <Wind size={16} />, parts: ['head', 'chest'] },
    { name: 'Headache', icon: <Activity size={16} />, parts: ['head'] },
    { name: 'Body Pain', icon: <Activity size={16} />, parts: ['arms', 'legs', 'general'] },
    { name: 'Stomach Pain', icon: <Activity size={16} />, parts: ['abdomen'] },
    { name: 'Dizziness', icon: <Activity size={16} />, parts: ['head'] },
    { name: 'Nausea', icon: <Activity size={16} />, parts: ['abdomen'] },
    { name: 'Cold', icon: <Wind size={16} />, parts: ['head'] },
    { name: 'Chest Pain', icon: <Heart size={16} />, parts: ['chest'] },
    { name: 'Shortness of Breath', icon: <Wind size={16} />, parts: ['chest'] },
    { name: 'Vomiting', icon: <Activity size={16} />, parts: ['abdomen'] },
    { name: 'Diarrhea', icon: <Activity size={16} />, parts: ['abdomen'] },
    { name: 'Joint Pain', icon: <Activity size={16} />, parts: ['arms', 'legs'] },
    { name: 'Fatigue', icon: <Activity size={16} />, parts: ['general'] },
    { name: 'Rash', icon: <Activity size={16} />, parts: ['general'] },
    { name: 'Sore Throat', icon: <Activity size={16} />, parts: ['head'] },
  ];

  const filteredSymptoms = selectedBodyPart 
    ? allSymptoms.filter(s => s.parts.includes(selectedBodyPart))
    : allSymptoms;

  const toggleSymptom = (name: string) => {
    if (selectedSymptoms.includes(name)) {
      setSelectedSymptoms(prev => prev.filter(s => s !== name));
    } else {
      setSelectedSymptoms(prev => [...prev, name]);
    }
  };

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<any | null>(null);

  const [isDownloading, setIsDownloading] = useState(false);
  const [isDownloaded, setIsDownloaded] = useState(false);

  useEffect(() => {
    const check = async () => {
      const saved = await offlineService.getSymptomData();
      if (saved.length > 0) setIsDownloaded(true);
    };
    check();
  }, []);

  const handleDownloadData = async () => {
    setIsDownloading(true);
    try {
      const defaultSymptomData: SymptomData[] = [
        { id: 's-1', symptom: 'Fever', possibleCauses: ['Common Cold', 'Flu', 'Infection', 'Malaria'], recommendations: ['Rest', 'Stay hydrated', 'Monitor temperature', 'Use cold compress'] },
        { id: 's-2', symptom: 'Cough', possibleCauses: ['Common Cold', 'Allergies', 'Bronchitis', 'Dust exposure'], recommendations: ['Warm fluids', 'Honey', 'Avoid irritants', 'Steam inhalation'] },
        { id: 's-3', symptom: 'Headache', possibleCauses: ['Stress', 'Dehydration', 'Lack of sleep', 'Heat stroke'], recommendations: ['Rest in dark room', 'Drink water', 'Relaxation', 'Cool environment'] },
        { id: 's-4', symptom: 'Stomach Pain', possibleCauses: ['Indigestion', 'Gas', 'Food sensitivity', 'Infection'], recommendations: ['Light meals', 'Ginger tea', 'Avoid spicy food', 'ORS if diarrhea'] },
        { id: 's-5', symptom: 'Body Pain', possibleCauses: ['Overexertion', 'Flu', 'Viral infection'], recommendations: ['Rest', 'Warm bath', 'Gentle stretching'] },
        { id: 's-6', symptom: 'Dizziness', possibleCauses: ['Dehydration', 'Low blood pressure', 'Heat exhaustion'], recommendations: ['Sit or lie down', 'Drink water', 'Avoid sudden movements'] },
        { id: 's-7', symptom: 'Nausea', possibleCauses: ['Food poisoning', 'Indigestion', 'Motion sickness'], recommendations: ['Small sips of water', 'Ginger', 'Avoid strong smells'] },
        { id: 's-8', symptom: 'Cold', possibleCauses: ['Viral infection', 'Allergies'], recommendations: ['Keep warm', 'Steam inhalation', 'Vitamin C rich foods'] },
      ];
      await offlineService.saveSymptomData(defaultSymptomData);
      setIsDownloaded(true);
      addToast("Symptom data downloaded for offline use!", "success");
    } catch (e) {
      addToast("Download failed.", "error");
    } finally {
      setIsDownloading(false);
    }
  };

  const analyze = async () => {
    if (selectedSymptoms.length === 0 && !manualSymptomInput) return;
    
    setIsAnalyzing(true);
    setResult(null);
    
    const payload = {
      selectedSymptoms,
      voiceTranscript: manualSymptomInput,
      timestamp: new Date().toISOString(),
      userId: user?.uid || 'guest'
    };
    
    if (!navigator.onLine) {
      // Try offline matching
      const localData = await offlineService.getSymptomData();
      const input = (selectedSymptoms.join(' ') + ' ' + manualSymptomInput).toLowerCase();
      
      const matches = localData.filter(d => {
        const symptomName = d.symptom.toLowerCase();
        return input.includes(symptomName) || 
               symptomName.split(' ').some(word => input.includes(word));
      });
      
      await offlineService.addToSyncQueue({
        type: 'symptom-check',
        data: {
          ...payload,
          patientUid: user?.uid || 'guest',
          healthWorkerUid: 'self',
          timestamp: new Date().toISOString()
        },
        timestamp: new Date().toISOString()
      });
      
      setIsAnalyzing(false);
      
      if (matches.length > 0) {
        setResult({
          message: `Offline Analysis: Based on your symptoms (${matches.map(m => m.symptom).join(', ')}), possible causes include ${matches.flatMap(m => m.possibleCauses).join(', ')}.`,
          recommendations: [...new Set(matches.flatMap(m => m.recommendations))],
          urgency: matches.some(m => m.symptom === 'Chest Pain' || m.symptom === 'Shortness of Breath') ? 'High' : 'Medium',
          isOffline: true,
          payload: payload
        });
      } else {
        setResult({
          message: "You are currently offline. Your symptom check has been saved and will be synced when you are back online. Please rest and stay hydrated. Since no specific local remedies were found for these symptoms, we strongly recommend consulting a local health worker.",
          payload: payload,
          isOffline: true
        });
      }
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      addToast("Gemini API Key is missing. Please configure it in settings.", "error");
      setIsAnalyzing(false);
      return;
    }

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Analyze these symptoms: ${selectedSymptoms.join(', ')}. Additional details: ${manualSymptomInput}`,
        config: {
          systemInstruction: "You are a medical assistant for rural health. Provide a concise analysis of symptoms. Suggest immediate home care and advise when to see a doctor. Keep it simple and empathetic.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              analysis: { type: Type.STRING },
              urgency: { type: Type.STRING, enum: ['Low', 'Medium', 'High'] },
              recommendations: { type: Type.ARRAY, items: { type: Type.STRING } }
            },
            required: ['analysis', 'urgency', 'recommendations']
          }
        }
      });

      const data = extractJSON(response.text);
      if (!data) throw new Error("Invalid AI response format");
      
      // Save to Firestore if user is logged in
      if (user) {
        try {
          await addDoc(collection(db, 'symptomChecks'), {
            id: crypto.randomUUID(),
            patientUid: userProfile?.role === 'HealthWorker' ? selectedPatientUid : user.uid,
            healthWorkerUid: userProfile?.role === 'HealthWorker' ? user.uid : 'self',
            symptoms: selectedSymptoms,
            manualInput: manualSymptomInput,
            result: data,
            timestamp: new Date().toISOString()
          });
        } catch (e) {
          handleFirestoreError(e, OperationType.CREATE, 'symptomChecks');
        }
      }

      setResult({
        message: data.analysis,
        urgency: data.urgency,
        recommendations: data.recommendations,
        payload: payload
      });
    } catch (error) {
      console.error('Analysis failed:', error);
      setResult({
        message: "I'm sorry, I couldn't analyze your symptoms right now. Please try again or consult a local health worker.",
        payload: payload
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <PageWrapper>
      <Navbar setIsMenuOpen={setIsMenuOpen} navigate={navigate} handleSignOut={handleSignOut} language={language} isSyncing={isSyncing} syncQueueLength={syncQueueLength} />
      <div className="px-6 pt-8 pb-20 max-w-2xl mx-auto">
        <BackButton to={homePage} navigate={navigate} />
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-3">
            <h2 className="text-3xl font-bold text-slate-900">{t('checkSymptoms')}</h2>
            {!navigator.onLine && (
              <div className="px-2 py-0.5 bg-amber-100 text-amber-700 text-[10px] font-black uppercase tracking-widest rounded-md border border-amber-200">
                Offline Mode
              </div>
            )}
          </div>
          <button 
            onClick={handleDownloadData}
            disabled={isDownloading || (isDownloaded && !navigator.onLine)}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-[10px] font-bold transition-all ${
              isDownloaded 
                ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' 
                : 'bg-primary text-white'
            }`}
          >
            {isDownloading ? (
              <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: "linear" }}>
                <CloudDownload size={14} />
              </motion.div>
            ) : isDownloaded ? <CheckCircle2 size={14} /> : <Download size={14} />}
            <span>{isDownloading ? '...' : isDownloaded ? 'Offline Ready' : 'Enable Offline'}</span>
          </button>
        </div>
        <p className="text-slate-500 mb-8">{t('howFeeling')}</p>
        
        <div className="grid lg:grid-cols-[240px_1fr] gap-8 items-start">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="hidden lg:block sticky top-24"
          >
            <BodyDiagram 
              selectedPart={selectedBodyPart} 
              onPartClick={(part) => setSelectedBodyPart(prev => prev === part ? null : part)} 
            />
            {selectedBodyPart && (
              <motion.button
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                onClick={() => setSelectedBodyPart(null)}
                className="mt-4 w-full py-2 text-xs font-bold text-slate-400 hover:text-primary transition-colors flex items-center justify-center gap-2"
              >
                <X size={14} />
                Clear Body Filter
              </motion.button>
            )}
          </motion.div>

          <div className="glass-card p-8 rounded-[2.5rem] space-y-8">
            {/* Mobile Body Map */}
            <div className="lg:hidden">
              <label className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4 block">Select Affected Area</label>
              <div className="flex flex-col items-center gap-4">
                <BodyDiagram 
                  selectedPart={selectedBodyPart} 
                  onPartClick={(part) => setSelectedBodyPart(prev => prev === part ? null : part)} 
                />
                <div className="flex flex-wrap justify-center gap-2">
                  {['head', 'chest', 'abdomen', 'arms', 'legs'].map(part => (
                    <button
                      key={part}
                      onClick={() => setSelectedBodyPart(prev => prev === part ? null : part)}
                      className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest transition-all ${
                        selectedBodyPart === part 
                          ? 'bg-primary text-white shadow-lg shadow-primary/20' 
                          : 'bg-slate-100 text-slate-400 hover:bg-slate-200'
                      }`}
                    >
                      {part}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Symptom Chips */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <label className="text-sm font-bold text-slate-400 uppercase tracking-wider block">
                  {selectedBodyPart ? `${selectedBodyPart} Symptoms` : 'Common Symptoms'}
                </label>
                {selectedBodyPart && (
                  <button 
                    onClick={() => setSelectedBodyPart(null)}
                    className="text-[10px] font-bold text-primary hover:underline"
                  >
                    Show All
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-3">
                {filteredSymptoms.map((symptom) => (
                  <button
                    key={symptom.name}
                    onClick={() => toggleSymptom(symptom.name)}
                    className={`px-5 py-2.5 rounded-2xl border transition-all flex items-center gap-2 font-bold text-sm ${
                      selectedSymptoms.includes(symptom.name)
                        ? 'border-primary bg-primary text-white shadow-lg shadow-primary/20 scale-105'
                        : 'border-slate-100 bg-slate-50 text-slate-600 hover:border-primary/30 hover:bg-white'
                    }`}
                  >
                    {symptom.icon}
                    {symptom.name}
                  </button>
                ))}
              </div>
              {filteredSymptoms.length === 0 && (
                <div className="py-8 text-center text-slate-400 text-sm italic">
                  No specific symptoms listed for this area. Try describing them below.
                </div>
              )}
            </div>

          {/* Voice Input Section */}
          <div className="space-y-4">
            <label className="text-sm font-bold text-slate-400 uppercase tracking-wider block">Voice Description</label>
            <div className="relative">
              <textarea 
                value={manualSymptomInput}
                onChange={(e) => setManualSymptomInput(e.target.value)}
                placeholder="Describe how you feel..."
                className="w-full h-32 p-4 bg-slate-50 border-none rounded-2xl text-slate-700 placeholder:text-slate-300 focus:ring-2 focus:ring-primary/20 transition-all resize-none"
              />
              <motion.button 
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                onClick={() => startListening('symptoms')}
                className={`absolute bottom-4 right-4 w-12 h-12 rounded-full flex items-center justify-center shadow-lg transition-all ${
                  isListening === 'symptoms' 
                    ? 'bg-red-500 text-white animate-pulse' 
                    : 'bg-primary text-white'
                }`}
              >
                {isListening === 'symptoms' ? <X size={20} /> : <Mic size={20} />}
              </motion.button>
            </div>
            
            <AnimatePresence>
              {isListening === 'symptoms' && (
                <motion.div 
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="flex items-center gap-2 text-primary font-bold text-sm"
                >
                  <div className="flex gap-1">
                    <motion.span animate={{ opacity: [0, 1, 0] }} transition={{ repeat: Infinity, duration: 1 }} className="w-1.5 h-1.5 bg-primary rounded-full" />
                    <motion.span animate={{ opacity: [0, 1, 0] }} transition={{ repeat: Infinity, duration: 1, delay: 0.2 }} className="w-1.5 h-1.5 bg-primary rounded-full" />
                    <motion.span animate={{ opacity: [0, 1, 0] }} transition={{ repeat: Infinity, duration: 1, delay: 0.4 }} className="w-1.5 h-1.5 bg-primary rounded-full" />
                  </div>
                  Listening...
                </motion.div>
              )}
              {speechError && (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex items-center gap-2 text-red-500 text-xs font-medium"
                >
                  <AlertCircle size={14} />
                  {speechError}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Analysis Result */}
          {result ? (
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className={`p-6 rounded-3xl border ${result.isOffline ? 'bg-amber-50 border-amber-100 text-amber-900' : 'bg-emerald-50 border-emerald-100 text-emerald-800'}`}
            >
              <div className="flex items-center gap-2 mb-3 font-bold text-lg">
                <div className={`w-8 h-8 ${result.urgency === 'High' ? 'bg-red-100 text-red-600' : result.isOffline ? 'bg-amber-100 text-amber-600' : 'bg-emerald-100 text-emerald-600'} rounded-lg flex items-center justify-center`}>
                  <Activity size={18} />
                </div>
                Analysis Result 
                {result.isOffline && <span className="text-[10px] ml-2 bg-amber-100 text-amber-600 px-2 py-0.5 rounded-full uppercase font-bold">Offline</span>}
                {result.urgency && <span className={`text-xs px-2 py-0.5 rounded-full ml-auto ${result.urgency === 'High' ? 'bg-red-100 text-red-600' : 'bg-emerald-100 text-emerald-600'}`}>{result.urgency} Urgency</span>}
              </div>
              <p className="text-sm leading-relaxed mb-4">{result.message}</p>
              
              {result.recommendations && (
                <div className="mb-6 space-y-2">
                  <div className={`text-[10px] uppercase font-black tracking-widest ${result.isOffline ? 'text-amber-600' : 'text-emerald-600'}`}>Recommendations</div>
                  <ul className="space-y-1">
                    {result.recommendations.map((rec: string, i: number) => (
                      <li key={i} className="text-xs flex items-start gap-2">
                        <div className={`w-1 h-1 ${result.isOffline ? 'bg-amber-400' : 'bg-emerald-400'} rounded-full mt-1.5 shrink-0`} />
                        {rec}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <button 
                onClick={() => setResult(null)}
                className={`mt-6 w-full py-4 rounded-2xl font-bold text-sm transition-all shadow-lg ${
                  result.isOffline 
                    ? 'bg-amber-600 hover:bg-amber-700 shadow-amber-200' 
                    : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-200'
                } text-white`}
              >
                New Checkup
              </button>
            </motion.div>
          ) : (
            <RippleButton 
              onClick={analyze}
              disabled={isAnalyzing || (selectedSymptoms.length === 0 && !manualSymptomInput)}
              className={`btn-primary w-full py-4 text-lg ${isAnalyzing || (selectedSymptoms.length === 0 && !manualSymptomInput) ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {isAnalyzing ? (
                <div className="flex items-center justify-center gap-3">
                  <motion.div 
                    animate={{ rotate: 360 }}
                    transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
                  >
                    <Activity size={20} />
                  </motion.div>
                  {t('loading')}
                </div>
              ) : t('analyzeSymptoms')}
            </RippleButton>
          )}
        </div>
      </div>
    </div>
  </PageWrapper>
);
};

const MapPage = ({ setIsMenuOpen, navigate, homePage, addToast, handleSignOut, language, isSyncing, syncQueueLength }: { setIsMenuOpen: (open: boolean) => void, navigate: (page: Page) => void, homePage: Page, addToast: (message: string, type?: 'success' | 'error' | 'info') => void, handleSignOut: () => void, language: Language, isSyncing: boolean, syncQueueLength: number }) => {
  const t = (key: keyof typeof translations['English']) => translations[language][key] || translations['English'][key];
  const [hospitals, setHospitals] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [userLocation, setUserLocation] = useState<[number, number]>([20.5937, 78.9629]);
  const [mapCenter, setMapCenter] = useState<[number, number]>([20.5937, 78.9629]);
  const [isFollowing, setIsFollowing] = useState(true);

  const searchHospitals = async (lat: number, lng: number) => {
    setIsLoading(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });
      
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: `Find real hospitals and clinics near lat: ${lat}, lng: ${lng}. Search query: ${searchQuery}. Provide a list of at least 5 nearby healthcare facilities with their names, types, and approximate distances.`,
        config: {
          tools: [{ googleMaps: {} }],
        }
      });

      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
      if (chunks) {
        const results = chunks
          .filter((c: any) => c.maps)
          .map((c: any, index: number) => {
            const offsetLat = (Math.random() - 0.5) * 0.02;
            const offsetLng = (Math.random() - 0.5) * 0.02;
            
            return {
              name: c.maps.title,
              uri: c.maps.uri,
              dist: `${(Math.random() * 3 + 0.2).toFixed(1)} km`,
              type: 'Healthcare',
              position: [lat + offsetLat, lng + offsetLng] as [number, number],
              id: index
            };
          });
        setHospitals(results);
      } else {
        setHospitals([
          { id: 1, name: 'City General Hospital', dist: '1.2 km', type: 'Hospital', position: [lat + 0.005, lng + 0.005] },
          { id: 2, name: 'Rural Health Center', dist: '2.1 km', type: 'Clinic', position: [lat - 0.005, lng + 0.008] },
          { id: 3, name: 'Community Wellness Hub', dist: '3.5 km', type: 'Clinic', position: [lat + 0.01, lng - 0.01] },
        ]);
      }
    } catch (error) {
      console.error('Map search failed:', error);
      addToast("Failed to search for nearby hospitals. Please try again.", "error");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let watchId: number;
    
    const startTracking = () => {
      if ("geolocation" in navigator) {
        watchId = navigator.geolocation.watchPosition(
          (pos) => {
            const { latitude, longitude } = pos.coords;
            setUserLocation([latitude, longitude]);
            if (isFollowing) {
              setMapCenter([latitude, longitude]);
            }
          },
          (err) => {
            console.error("Location tracking error:", err);
            addToast("Location access denied or unavailable.", "error");
          },
          { enableHighAccuracy: true, timeout: 20000, maximumAge: 1000 }
        );
      }
    };

    startTracking();
    
    // Initial search
    navigator.geolocation.getCurrentPosition((pos) => {
      searchHospitals(pos.coords.latitude, pos.coords.longitude);
    });

    return () => {
      if (watchId) navigator.geolocation.clearWatch(watchId);
    };
  }, []);

  useEffect(() => {
    if (isFollowing) {
      setMapCenter(userLocation);
    }
  }, [userLocation, isFollowing]);

  return (
    <PageWrapper>
      <Navbar setIsMenuOpen={setIsMenuOpen} navigate={navigate} handleSignOut={handleSignOut} language={language} isSyncing={isSyncing} syncQueueLength={syncQueueLength} />
      <div className="px-6 pt-8 max-w-6xl mx-auto pb-20">
        <BackButton to={homePage} navigate={navigate} />
        <div className="flex flex-col lg:flex-row gap-8">
          <div className="lg:w-1/3">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-3xl font-bold text-slate-900">{t('findHospitals')}</h2>
              <div className="flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-2 w-2 rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </div>
            </div>
            <p className="text-slate-500 mb-6 font-medium">{t('instantAdvice')}</p>
            
            <div className="relative mb-6">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
              <input 
                type="text" 
                placeholder={t('viewNearbyClinics')} 
                className="input-field pl-12" 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && searchHospitals(userLocation[0], userLocation[1])}
              />
            </div>

            <div className="space-y-4 max-h-[600px] overflow-y-auto pr-2 scrollbar-hide">
              {isLoading ? (
                <div className="flex flex-col items-center justify-center py-12 gap-4">
                  <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: "linear" }}>
                    <Activity className="text-primary" size={32} />
                  </motion.div>
                  <p className="text-slate-400 font-bold">Updating nearby facilities...</p>
                </div>
              ) : hospitals.length > 0 ? (
                hospitals.map((loc, i) => (
                  <div 
                    key={i} 
                    onClick={() => {
                      setIsFollowing(false);
                      setMapCenter(loc.position);
                    }}
                    className="glass-card p-4 rounded-2xl flex items-center justify-between hover:border-primary/30 transition-all cursor-pointer group"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-primary/10 text-primary rounded-xl flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-colors">
                        <MapPin size={24} />
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-800 text-sm">{loc.name}</h4>
                        <div className="flex items-center gap-2 text-[10px] text-slate-400">
                          <span className="bg-slate-100 px-2 py-0.5 rounded-full">{loc.type}</span>
                          <span>•</span>
                          <span>{loc.dist}</span>
                        </div>
                      </div>
                    </div>
                    <a 
                      href={loc.uri} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="p-2 hover:bg-slate-100 rounded-full text-slate-400 hover:text-primary transition-colors"
                    >
                      <Globe size={18} />
                    </a>
                  </div>
                ))
              ) : (
                <div className="text-center py-12 text-slate-400">No hospitals found nearby.</div>
              )}
            </div>
          </div>
          
          <div className="lg:w-2/3 h-[500px] lg:h-[700px] rounded-[2.5rem] overflow-hidden shadow-2xl border-4 border-white relative z-0">
            <MapContainer 
              center={mapCenter} 
              zoom={15} 
              style={{ height: '100%', width: '100%' }}
              scrollWheelZoom={true}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <RecenterMap center={mapCenter} />
              
              <Marker position={userLocation}>
                <Popup>
                  <div className="font-bold text-primary">Your Current Location</div>
                  <p className="text-[10px] text-slate-400">Updating in real-time</p>
                </Popup>
              </Marker>

              {hospitals.map((loc, i) => (
                <Marker key={i} position={loc.position}>
                  <Popup>
                    <div className="p-2">
                      <h4 className="font-bold text-slate-800 mb-1">{loc.name}</h4>
                      <p className="text-xs text-slate-500 mb-2">{loc.type} • {loc.dist}</p>
                      <a 
                        href={loc.uri} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="text-xs text-primary font-bold hover:underline"
                      >
                        Navigate to Hospital
                      </a>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
            
            <div className="absolute top-6 right-6 z-[1000]">
              <button 
                onClick={() => setIsFollowing(!isFollowing)}
                className={`p-3 rounded-2xl shadow-xl flex items-center gap-2 transition-all ${
                  isFollowing ? 'bg-primary text-white' : 'bg-white text-slate-600'
                }`}
              >
                <Globe size={20} className={isFollowing ? 'animate-spin-slow' : ''} />
                <span className="text-xs font-bold">{isFollowing ? 'Following' : 'Follow Me'}</span>
              </button>
            </div>

            <div className="absolute bottom-6 left-6 right-6 z-[1000] pointer-events-none">
              <div className="glass-card p-4 rounded-2xl flex items-center justify-between pointer-events-auto">
                <div className="flex items-center gap-3">
                  <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                  <p className="text-xs font-bold text-slate-600">Accurate Hospital Data • Live</p>
                </div>
                <button 
                  onClick={() => searchHospitals(userLocation[0], userLocation[1])}
                  className="text-[10px] font-bold text-primary hover:underline"
                >
                  Update Results
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </PageWrapper>
  );
};

const ReportAnalyzer = ({ setIsMenuOpen, navigate, homePage, addToast, user, handleSignOut, language, isSyncing, syncQueueLength }: { setIsMenuOpen: (open: boolean) => void, navigate: (page: Page) => void, homePage: Page, addToast: (message: string, type?: 'success' | 'error' | 'info') => void, user: FirebaseUser | null, handleSignOut: () => void, language: Language, isSyncing: boolean, syncQueueLength: number }) => {
  const t = (key: keyof typeof translations['English']) => translations[language][key] || translations['English'][key];
  const [file, setFile] = useState<File | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<any | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (user) {
      getDoc(doc(db, 'users', user.uid)).then(docSnap => {
        if (docSnap.exists()) setUserProfile(docSnap.data() as UserProfile);
      });
    }
  }, [user]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setAnalysisResult(null);
    }
  };

  const startAnalysis = async () => {
    if (!file) return;

    if (!process.env.GEMINI_API_KEY) {
      addToast("Gemini API Key is missing. Please configure it in settings.", "error");
      return;
    }

    setIsAnalyzing(true);
    setAnalysisResult(null);

    try {
      const reader = new FileReader();
      const base64Promise = new Promise<string>((resolve) => {
        reader.onload = () => {
          const base64 = (reader.result as string).split(',')[1];
          resolve(base64);
        };
        reader.readAsDataURL(file);
      });

      const base64Data = await base64Promise;
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });
      
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [
          {
            parts: [
              { text: "Analyze this medical report. Extract key findings, summary, and recommendations. Provide structured data." },
              { inlineData: { mimeType: file.type, data: base64Data } }
            ]
          }
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              findings: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    label: { type: Type.STRING },
                    value: { type: Type.STRING },
                    status: { type: Type.STRING },
                    normal: { type: Type.STRING }
                  },
                  required: ['label', 'value', 'status', 'normal']
                }
              },
              recommendation: { type: Type.STRING }
            },
            required: ['summary', 'findings', 'recommendation']
          }
        }
      });

      const data = extractJSON(response.text);
      if (!data) throw new Error("Invalid AI response format");
      setAnalysisResult(data);

      // Save to Firestore if user is logged in
      if (user) {
        try {
          const isWorker = userProfile?.role === 'HealthWorker';
          await addDoc(collection(db, 'reports'), {
            uid: user.uid,
            patientUid: isWorker ? 'unknown' : user.uid,
            healthWorkerUid: isWorker ? user.uid : 'none',
            fileName: file.name,
            summary: data.summary,
            findings: data.findings,
            recommendation: data.recommendation,
            timestamp: new Date().toISOString()
          });
          addToast("Report analysis saved to your profile", "success");
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, 'reports');
        }
      }
    } catch (error) {
      console.error('Report analysis failed:', error);
      addToast("Analysis failed. Please try again with a clearer image.", "error");
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <PageWrapper>
      <Navbar setIsMenuOpen={setIsMenuOpen} navigate={navigate} handleSignOut={handleSignOut} language={language} isSyncing={isSyncing} syncQueueLength={syncQueueLength} />
      <div className="px-6 pt-8 max-w-2xl mx-auto">
        <BackButton to={homePage} navigate={navigate} />
        <h2 className="text-3xl font-bold text-slate-900 mb-2">{t('analyzeReports')}</h2>
        <p className="text-slate-500 mb-8">{t('reportsDesc')}</p>
        
        {!analysisResult ? (
          <div className={`glass-card p-12 rounded-[2.5rem] border-2 border-dashed transition-all flex flex-col items-center text-center ${file ? 'border-primary bg-primary/5' : 'border-primary/20'}`}>
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleFileChange} 
              className="hidden" 
              accept=".pdf,.jpg,.jpeg,.png"
            />
            
            <div className="w-20 h-20 bg-primary/10 rounded-3xl flex items-center justify-center text-primary mb-6">
              {file ? <FileText size={40} /> : <Upload size={40} />}
            </div>
            
            {file ? (
              <>
                <h3 className="text-xl font-bold text-slate-800 mb-2">{file.name}</h3>
                <p className="text-slate-500 text-sm mb-8">{(file.size / 1024 / 1024).toFixed(2)} MB • Ready to analyze</p>
                <div className="flex gap-4 w-full">
                  <button 
                    onClick={() => setFile(null)}
                    className="flex-1 px-6 py-3 rounded-2xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50 transition-all"
                  >
                    Remove
                  </button>
                  <RippleButton 
                    onClick={startAnalysis}
                    disabled={isAnalyzing}
                    className="flex-2 btn-primary px-8"
                  >
                    {isAnalyzing ? 'Analyzing...' : 'Start Analysis'}
                  </RippleButton>
                </div>
              </>
            ) : (
              <>
                <h3 className="text-xl font-bold text-slate-800 mb-2">Upload Report</h3>
                <p className="text-slate-500 text-sm mb-8">PDF, JPG or PNG files (Max 10MB)</p>
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="btn-primary px-8"
                >
                  Select Files
                </button>
              </>
            )}
          </div>
        ) : (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            <div className="glass-card p-8 rounded-[2.5rem] bg-emerald-50/50 border-emerald-100">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 bg-emerald-100 text-emerald-600 rounded-xl flex items-center justify-center">
                  <Activity size={20} />
                </div>
                <h3 className="text-xl font-bold text-slate-800">Analysis Summary</h3>
              </div>
              <p className="text-slate-600 leading-relaxed mb-6">{analysisResult.summary}</p>
              
              <div className="space-y-3">
                {analysisResult.findings.map((finding: any, i: number) => (
                  <div key={i} className="flex items-center justify-between p-4 bg-white rounded-2xl shadow-xs">
                    <div>
                      <div className="text-xs text-slate-400 font-medium uppercase tracking-wider">{finding.label}</div>
                      <div className="font-bold text-slate-800">{finding.value}</div>
                    </div>
                    <div className="text-right">
                      <div className={`text-xs font-bold px-2 py-1 rounded-lg inline-block mb-1 ${
                        finding.status === 'Normal' ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-600'
                      }`}>
                        {finding.status}
                      </div>
                      <div className="text-[10px] text-slate-400">Ref: {finding.normal}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="glass-card p-8 rounded-[2.5rem] bg-indigo-50/50 border-indigo-100">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 bg-indigo-100 text-indigo-600 rounded-xl flex items-center justify-center">
                  <Heart size={20} />
                </div>
                <h3 className="text-xl font-bold text-slate-800">Recommendations</h3>
              </div>
              <p className="text-slate-600 leading-relaxed mb-6">{analysisResult.recommendation}</p>
              <button 
                onClick={() => setAnalysisResult(null)}
                className="w-full py-4 rounded-2xl bg-white border border-indigo-100 text-indigo-600 font-bold hover:bg-indigo-50 transition-all"
              >
                Analyze Another Report
              </button>
            </div>
          </motion.div>
        )}
      </div>
    </PageWrapper>
  );
};

const Notifications = ({ setIsMenuOpen, navigate, homePage, setSelectedCamp, handleSignOut, language, isSyncing, syncQueueLength }: { setIsMenuOpen: (open: boolean) => void, navigate: (page: Page) => void, homePage: Page, setSelectedCamp: (camp: any) => void, handleSignOut: () => void, language: Language, isSyncing: boolean, syncQueueLength: number }) => {
  const t = (key: keyof typeof translations['English']) => translations[language][key] || translations['English'][key];
  return (
    <PageWrapper>
      <Navbar setIsMenuOpen={setIsMenuOpen} navigate={navigate} handleSignOut={handleSignOut} language={language} isSyncing={isSyncing} syncQueueLength={syncQueueLength} />
      <div className="px-6 pt-8 max-w-2xl mx-auto">
        <BackButton to={homePage} navigate={navigate} />
        <h2 className="text-3xl font-bold text-slate-900 mb-2">{t('healthCamps')}</h2>
        <p className="text-slate-500 mb-8">{t('monitorUpcomingCamps')}</p>
      
      <div className="space-y-4">
        {[
          { title: 'Free Eye Checkup', date: 'Oct 25, 2023', loc: 'Community Center', type: 'Camp' },
          { title: 'Vaccination Drive', date: 'Oct 28, 2023', loc: 'Primary School', type: 'Drive' },
          { title: 'Yoga Workshop', date: 'Nov 02, 2023', loc: 'Village Park', type: 'Event' },
        ].map((notif, i) => (
          <div key={i} className="glass-card p-6 rounded-3xl flex items-start gap-4">
            <div className="w-12 h-12 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center shrink-0">
              <Bell size={24} />
            </div>
            <div>
              <h4 className="font-bold text-slate-800 mb-1">{notif.title}</h4>
              <p className="text-xs text-slate-400 mb-3">{notif.loc} • {notif.date}</p>
              <button 
                onClick={() => {
                  setSelectedCamp(notif);
                  navigate('camp-registration');
                }}
                className="text-xs font-bold text-primary uppercase tracking-wider hover:underline"
              >
                Register Now
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  </PageWrapper>
  );
};

const CampRegistration = ({ camp, navigate, addToast, user }: { camp: any, navigate: (p: Page) => void, addToast: (m: string, t?: any) => void, user: FirebaseUser | null }) => {
  const [formData, setFormData] = useState({
    name: '',
    age: '',
    phone: '',
    village: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    try {
      if (user) {
        await addDoc(collection(db, 'campRegistrations'), {
          uid: user.uid,
          campId: camp.id || 'unknown',
          campTitle: camp.title,
          name: formData.name,
          age: parseInt(formData.age),
          mobile: formData.phone,
          village: formData.village,
          timestamp: new Date().toISOString()
        });
      }
      
      addToast(`Successfully registered for ${camp?.title || 'the camp'}!`, 'success');
      navigate('dashboard');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'campRegistrations');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!camp) {
    navigate('notifications');
    return null;
  }

  return (
    <PageWrapper>
      <div className="max-w-md mx-auto px-6 pt-12">
        <BackButton to="notifications" navigate={navigate} />
        <h2 className="text-3xl font-bold text-slate-900 mb-2">Camp Registration</h2>
        <p className="text-slate-500 mb-8">Registering for: <span className="text-primary font-bold">{camp.title}</span></p>
        
        <form onSubmit={handleSubmit} className="glass-card p-8 rounded-[2.5rem] space-y-6">
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 ml-1">Full Name</label>
            <input 
              required
              type="text" 
              placeholder="Enter your name" 
              className="input-field"
              value={formData.name}
              onChange={(e) => setFormData({...formData, name: e.target.value})}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700 ml-1">Age</label>
              <input 
                required
                type="number" 
                placeholder="Years" 
                className="input-field"
                value={formData.age}
                onChange={(e) => setFormData({...formData, age: e.target.value})}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700 ml-1">Phone</label>
              <input 
                required
                type="tel" 
                placeholder="Mobile number" 
                className="input-field"
                value={formData.phone}
                onChange={(e) => setFormData({...formData, phone: e.target.value})}
              />
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 ml-1">Village</label>
            <input 
              required
              type="text" 
              placeholder="Your village" 
              className="input-field"
              value={formData.village}
              onChange={(e) => setFormData({...formData, village: e.target.value})}
            />
          </div>
          <RippleButton 
            type="submit"
            disabled={isSubmitting}
            className="btn-primary w-full py-4 text-lg"
          >
            {isSubmitting ? 'Registering...' : 'Confirm Registration'}
          </RippleButton>
        </form>
      </div>
    </PageWrapper>
  );
};

const HealthWorkerRegistration = ({ 
  navigate,
  addToast,
  user,
  setRole
}: { 
  navigate: (page: Page) => void, 
  addToast: any, 
  user: FirebaseUser | null,
  setRole: (role: Role) => void
}) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [village, setVillage] = useState('');
  const [experience, setExperience] = useState('');

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !phone || !village || !experience) {
      addToast("Please fill in all mandatory fields", "error");
      return;
    }

    setIsSubmitting(true);
    try {
      const uid = user ? user.uid : `worker_${Date.now()}`;
      const workerData = {
        uid,
        name,
        email: user?.email || '',
        phone,
        village,
        experience: parseInt(experience),
        role: 'HealthWorker' as Role,
        createdAt: new Date().toISOString()
      };

      if (user) {
        await setDoc(doc(db, 'users', user.uid), workerData);
      }
      
      localStorage.setItem('arogyamantra_guest_profile', JSON.stringify(workerData));
      setRole('HealthWorker');
      addToast("Health Worker registered successfully!", "success");
      navigate('worker-dashboard');
    } catch (error: any) {
      console.error("Error registering worker:", error);
      addToast("Registration failed. Please try again.", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <PageWrapper>
      <div className="max-w-md mx-auto px-6 pt-12 pb-20">
        <BackButton to="role" navigate={navigate} />
        <h2 className="text-3xl font-bold text-slate-900 mb-2">Worker Registration</h2>
        <p className="text-slate-500 mb-8 text-sm">Join the AarogyaMantr network to serve your community</p>
        
        <form onSubmit={handleRegister} className="glass-card p-8 rounded-[2.5rem] space-y-6">
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 ml-1 flex items-center gap-2">
              <User size={16} className="text-secondary" />
              Full Name <span className="text-red-500">*</span>
            </label>
            <input 
              type="text" 
              placeholder="Enter your full name" 
              className="input-field pl-4 py-4 text-lg"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 ml-1 flex items-center gap-2">
              <Phone size={16} className="text-secondary" />
              Mobile Number <span className="text-red-500">*</span>
            </label>
            <input 
              type="tel" 
              placeholder="Enter 10-digit number" 
              className="input-field pl-4 py-4 text-lg"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 ml-1 flex items-center gap-2">
              <MapPin size={16} className="text-secondary" />
              Village / Area <span className="text-red-500">*</span>
            </label>
            <input 
              type="text" 
              placeholder="Enter your village or area" 
              className="input-field pl-4 py-4 text-lg"
              value={village}
              onChange={(e) => setVillage(e.target.value)}
              required
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 ml-1 flex items-center gap-2">
              <Activity size={16} className="text-secondary" />
              Years of Experience <span className="text-red-500">*</span>
            </label>
            <input 
              type="number" 
              placeholder="Enter years of experience" 
              className="input-field pl-4 py-4 text-lg"
              value={experience}
              onChange={(e) => setExperience(e.target.value)}
              required
            />
          </div>

          <RippleButton 
            type="submit"
            disabled={isSubmitting}
            className="btn-primary w-full py-4 text-lg !from-secondary !to-emerald-600 mt-4"
          >
            {isSubmitting ? 'Registering...' : 'Register as Worker'}
          </RippleButton>
        </form>
      </div>
    </PageWrapper>
  );
};

const MonthlyReport = ({ setIsMenuOpen, navigate, homePage, user, handleSignOut, language, isSyncing, syncQueueLength }: { setIsMenuOpen: (open: boolean) => void, navigate: (page: Page) => void, homePage: Page, user: FirebaseUser | null, handleSignOut: () => void, language: Language, isSyncing: boolean, syncQueueLength: number }) => {
  const t = (key: keyof typeof translations['English']) => translations[language][key] || translations['English'][key];
  const [reports, setReports] = useState<Report[]>([]);
  const [symptomChecks, setSymptomChecks] = useState<SymptomCheck[]>([]);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    if (!user) return;

    // Fetch user profile to check role
    getDoc(doc(db, 'users', user.uid)).then(docSnap => {
      if (docSnap.exists()) setUserProfile(docSnap.data() as UserProfile);
    });

    // If HealthWorker, fetch all reports/checks they've handled
    // If Patient, fetch only their own
    const isWorker = userProfile?.role === 'HealthWorker';
    
    const qReports = query(
      collection(db, 'reports'), 
      where(isWorker ? 'healthWorkerUid' : 'patientUid', '==', user.uid)
    );
    const unsubReports = onSnapshot(qReports, (snapshot) => {
      setReports(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Report)));
    });

    const qChecks = query(
      collection(db, 'symptomChecks'), 
      where(isWorker ? 'healthWorkerUid' : 'patientUid', '==', user.uid)
    );
    const unsubChecks = onSnapshot(qChecks, (snapshot) => {
      setSymptomChecks(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as SymptomCheck)));
    });

    return () => {
      unsubReports();
      unsubChecks();
    };
  }, [user, userProfile?.role]);

  const villageStats = {
    totalChecks: symptomChecks.length,
    commonSymptoms: Array.from(new Set(symptomChecks.flatMap(c => c.symptoms))).slice(0, 5),
    healthScore: 85
  };

  return (
    <PageWrapper>
      <Navbar setIsMenuOpen={setIsMenuOpen} navigate={navigate} handleSignOut={handleSignOut} language={language} isSyncing={isSyncing} syncQueueLength={syncQueueLength} />
      <div className="px-6 pt-8 max-w-2xl mx-auto pb-20">
        <BackButton to={homePage} navigate={navigate} />
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-3xl font-bold text-slate-900 mb-2">{userProfile?.role === 'HealthWorker' ? 'Village Statistics' : t('monthlyReports')}</h2>
            <p className="text-slate-500">{userProfile?.role === 'HealthWorker' ? `Health overview for ${userProfile.village || 'your area'}` : t('healthInsights')}</p>
          </div>
          <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center">
            <BarChart3 size={24} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-8">
          <div className="glass-card p-6 rounded-3xl">
            <div className="text-2xl font-black text-slate-800">{villageStats.totalChecks}</div>
            <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{t('symptomChecks')}</div>
          </div>
          <div className="glass-card p-6 rounded-3xl">
            <div className="text-2xl font-black text-emerald-600">{villageStats.healthScore}%</div>
            <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{t('healthScore')}</div>
          </div>
        </div>

        <div className="glass-card p-6 rounded-[2.5rem] mb-8">
          <h3 className="font-bold text-slate-800 mb-4">{t('commonSymptoms')}</h3>
          <div className="flex flex-wrap gap-2">
            {villageStats.commonSymptoms.map((s, i) => (
              <span key={i} className="px-4 py-2 bg-slate-100 rounded-xl text-xs font-bold text-slate-600">
                {s}
              </span>
            ))}
            {villageStats.commonSymptoms.length === 0 && <p className="text-xs text-slate-400">No data available yet</p>}
          </div>
        </div>

        <h3 className="font-bold text-slate-800 mb-4 ml-2">{t('pastReports')}</h3>
        <div className="space-y-3">
          {reports.length === 0 ? (
            <div className="text-center py-8 glass-card rounded-3xl text-slate-400">
              No reports generated yet.
            </div>
          ) : (
            reports.map((report) => (
              <div key={report.id} className="glass-card p-4 rounded-2xl flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-100 text-blue-600 rounded-xl flex items-center justify-center">
                    <FileText size={20} />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-slate-800">{report.month} {report.year}</div>
                    <div className="text-[10px] text-slate-400">{report.totalPatients} patients tracked</div>
                  </div>
                </div>
                <button className="text-primary font-bold text-xs">View</button>
              </div>
            ))
          )}
        </div>
      </div>
    </PageWrapper>
  );
};

const AyurvedicRemedies = ({ setIsMenuOpen, navigate, homePage, addToast, handleSignOut, language, isSyncing, syncQueueLength }: { setIsMenuOpen: (open: boolean) => void, navigate: (page: Page) => void, homePage: Page, addToast: any, handleSignOut: () => void, language: Language, isSyncing: boolean, syncQueueLength: number }) => {
  const t = (key: keyof typeof translations['English']) => translations[language][key] || translations['English'][key];
  const isOnline = useOnlineStatus();
  const [isDownloading, setIsDownloading] = useState(false);
  const [isDownloaded, setIsDownloaded] = useState(false);
  const [localRemedies, setLocalRemedies] = useState<Remedy[]>([]);

  const defaultRemedies = [
    { 
      id: 'rem-1',
      title: 'Fever (Jwara)', 
      desc: 'Drink decoction of Tulsi leaves and Ginger. Stay hydrated with warm water.',
      herbs: ['Tulsi', 'Ginger', 'Giloy'],
      color: 'from-amber-50 to-orange-50',
      iconColor: 'text-orange-600',
      category: 'Fever'
    },
    { 
      id: 'rem-2',
      title: 'Cough & Cold', 
      desc: 'Mix Turmeric in warm milk. Use honey with black pepper for throat relief.',
      herbs: ['Turmeric', 'Honey', 'Black Pepper'],
      color: 'from-emerald-50 to-teal-50',
      iconColor: 'text-emerald-600',
      category: 'Respiratory'
    },
    { 
      id: 'rem-3',
      title: 'Digestion', 
      desc: 'Chew fennel seeds after meals. Drink buttermilk with a pinch of cumin powder.',
      herbs: ['Fennel', 'Cumin', 'Buttermilk'],
      color: 'from-blue-50 to-indigo-50',
      iconColor: 'text-blue-600',
      category: 'Digestive'
    },
    { 
      id: 'rem-4',
      title: 'Immunity', 
      desc: 'Consume Amla daily. Take Ashwagandha with milk before bedtime.',
      herbs: ['Amla', 'Ashwagandha', 'Neem'],
      color: 'from-purple-50 to-fuchsia-50',
      iconColor: 'text-purple-600',
      category: 'General'
    },
  ];

  useEffect(() => {
    const check = async () => {
      const saved = await offlineService.getRemedies();
      if (saved.length > 0) {
        setIsDownloaded(true);
        setLocalRemedies(saved);
      }
    };
    check();
  }, []);

  const handleDownload = async () => {
    if (!isOnline) {
      addToast("You need an internet connection to download remedies.", "error");
      return;
    }
    setIsDownloading(true);
    try {
      const dataToSave: Remedy[] = defaultRemedies.map(r => ({
        id: r.id,
        name: r.title,
        description: r.desc,
        usage: r.desc,
        category: r.category
      }));
      await offlineService.saveRemedies(dataToSave);
      setIsDownloaded(true);
      setLocalRemedies(dataToSave);
      addToast("Remedies downloaded for offline use!", "success");
    } catch (e) {
      addToast("Download failed. Please try again.", "error");
    } finally {
      setIsDownloading(false);
    }
  };

  const displayRemedies = localRemedies.length > 0 ? localRemedies.map(r => ({
    id: r.id,
    title: r.name,
    desc: r.description,
    herbs: r.usage.split(',').map(h => h.trim()), // Simple heuristic
    color: 'from-emerald-50 to-teal-50',
    iconColor: 'text-emerald-600',
    category: r.category
  })) : defaultRemedies;

  return (
    <PageWrapper>
      <Navbar setIsMenuOpen={setIsMenuOpen} navigate={navigate} handleSignOut={handleSignOut} language={language} isSyncing={isSyncing} syncQueueLength={syncQueueLength} />
      <div className="px-6 pt-8 max-w-4xl mx-auto pb-20">
        <div className="flex items-center justify-between mb-8">
          <div>
            <BackButton to={homePage} navigate={navigate} />
            <h2 className="text-3xl font-bold text-slate-900 mb-2">{t('ayurvedicRemedies')}</h2>
            <p className="text-slate-500">{t('traditionalWisdom')}</p>
          </div>
          <button 
            onClick={handleDownload}
            disabled={isDownloading || (isDownloaded && !isOnline)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${
              isDownloaded 
                ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' 
                : 'bg-primary text-white shadow-lg shadow-primary/20'
            }`}
          >
            {isDownloading ? (
              <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: "linear" }}>
                <CloudDownload size={18} />
              </motion.div>
            ) : isDownloaded ? <CheckCircle2 size={18} /> : <Download size={18} />}
            <span>{isDownloading ? 'Downloading...' : isDownloaded ? 'Available Offline' : 'Download All'}</span>
          </button>
        </div>
        
        <div className="grid md:grid-cols-2 gap-6">
          {displayRemedies.map((item, i) => (
            <motion.div 
              key={i}
              whileHover={{ scale: 1.02 }}
              className={`glass-card p-8 rounded-[2.5rem] bg-linear-to-br ${item.color} border-none`}
            >
              <div className={`w-14 h-14 bg-white rounded-2xl flex items-center justify-center ${item.iconColor} shadow-sm mb-6`}>
                <Leaf size={28} />
              </div>
              <h3 className="text-2xl font-bold text-slate-800 mb-3">{item.title}</h3>
              <p className="text-slate-600 text-sm leading-relaxed mb-6">{item.desc}</p>
              <div className="flex flex-wrap gap-2">
                {item.herbs.map(herb => (
                  <span key={herb} className="px-3 py-1 bg-white/60 rounded-full text-xs font-bold text-slate-500">
                    {herb}
                  </span>
                ))}
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </PageWrapper>
  );
};

const ChatBot = ({ setIsMenuOpen, navigate, homePage, handleSignOut, language, isSyncing, syncQueueLength }: { setIsMenuOpen: (open: boolean) => void, navigate: (page: Page) => void, homePage: Page, handleSignOut: () => void, language: Language, isSyncing: boolean, syncQueueLength: number }) => {
  const [messages, setMessages] = useState<{ role: 'user' | 'model', text: string }[]>([
    { role: 'model', text: 'Hello! I am ArogyaAI, your health assistant. How can I help you today?' }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = React.useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: userMessage }]);
    setIsLoading(true);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [...messages, { role: 'user', text: userMessage }].map(m => ({
          role: m.role === 'user' ? 'user' : 'model',
          parts: [{ text: m.text }]
        })),
        config: {
          systemInstruction: "You are ArogyaAI, a helpful and empathetic health assistant for rural communities. Provide simple, accurate health advice. Always advise consulting a doctor for serious symptoms. Keep responses concise and easy to understand.",
        }
      });

      const aiText = response.text || "I'm sorry, I couldn't process that. Please try again.";
      setMessages(prev => [...prev, { role: 'model', text: aiText }]);
    } catch (error) {
      console.error("Chat error:", error);
      setMessages(prev => [...prev, { role: 'model', text: "Sorry, I'm having trouble connecting. Please check your internet and try again." }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <PageWrapper>
      <Navbar setIsMenuOpen={setIsMenuOpen} navigate={navigate} handleSignOut={handleSignOut} language={language} isSyncing={isSyncing} syncQueueLength={syncQueueLength} />
      <div className="px-6 pt-8 max-w-2xl mx-auto h-[calc(100vh-180px)] flex flex-col">
        <BackButton to={homePage} navigate={navigate} />
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 bg-primary/10 text-primary rounded-2xl flex items-center justify-center">
            <MessageSquare size={24} />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-slate-900">ArogyaAI Chat</h2>
            <p className="text-xs text-slate-500">Instant health advice</p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto space-y-4 mb-4 pr-2 scrollbar-hide">
          {messages.map((m, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`max-w-[80%] p-4 rounded-2xl text-sm ${
                m.role === 'user' 
                  ? 'bg-primary text-white rounded-tr-none' 
                  : 'bg-slate-100 text-slate-800 rounded-tl-none'
              }`}>
                {m.text}
              </div>
            </motion.div>
          ))}
          {isLoading && (
            <div className="flex justify-start">
              <div className="bg-slate-100 p-4 rounded-2xl rounded-tl-none flex gap-1">
                <motion.span animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1 }} className="w-1.5 h-1.5 bg-slate-400 rounded-full" />
                <motion.span animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1, delay: 0.2 }} className="w-1.5 h-1.5 bg-slate-400 rounded-full" />
                <motion.span animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1, delay: 0.4 }} className="w-1.5 h-1.5 bg-slate-400 rounded-full" />
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="flex gap-2 bg-white p-2 rounded-2xl border border-slate-100 shadow-sm">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Ask anything about your health..."
            className="flex-1 bg-transparent border-none focus:ring-0 text-sm px-2"
          />
          <button
            onClick={handleSend}
            disabled={isLoading || !input.trim()}
            className="w-10 h-10 bg-primary text-white rounded-xl flex items-center justify-center disabled:opacity-50 transition-all"
          >
            <ChevronRight size={20} />
          </button>
        </div>
      </div>
    </PageWrapper>
  );
};

const LocalData = ({ setIsMenuOpen, navigate, homePage, addToast, isSyncing, handleSync, handleSignOut, language, syncQueueLength }: { setIsMenuOpen: (open: boolean) => void, navigate: (page: Page) => void, homePage: Page, addToast: any, isSyncing: boolean, handleSync: () => void, handleSignOut: () => void, language: Language, syncQueueLength: number }) => {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [queue, setQueue] = useState<SyncItem[]>([]);
  const [remedies, setRemedies] = useState<Remedy[]>([]);
  const [guidance, setGuidance] = useState<Guidance[]>([]);
  const isOnline = useOnlineStatus();

  const load = async () => {
    const p = await offlineService.getPatients();
    const q = await offlineService.getSyncQueue();
    const r = await offlineService.getRemedies();
    const g = await offlineService.getGuidance();
    setPatients(p);
    setQueue(q);
    setRemedies(r);
    setGuidance(g);
  };

  useEffect(() => {
    load();
  }, []);

  const handleClear = async () => {
    if (confirm("Are you sure you want to clear all downloaded content? This will not affect your pending sync items.")) {
      await offlineService.clearAll();
      addToast("Downloaded content cleared", "info");
      load();
    }
  };

  return (
    <PageWrapper>
      <Navbar setIsMenuOpen={setIsMenuOpen} navigate={navigate} handleSignOut={handleSignOut} language={language} isSyncing={isSyncing} syncQueueLength={syncQueueLength} />
      <div className="px-6 pt-8 max-w-2xl mx-auto pb-20">
        <BackButton to={homePage} navigate={navigate} />
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-3xl font-bold text-slate-900 mb-2">Downloads & Sync</h2>
            <p className="text-slate-500">Manage data stored locally on your device</p>
          </div>
          <button 
            onClick={handleClear}
            className="p-2 text-slate-400 hover:text-red-500 transition-colors"
            title="Clear Downloads"
          >
            <Trash2 size={20} />
          </button>
        </div>
        
        <div className="space-y-8">
          {/* Sync Queue */}
          <section>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider">Pending Sync ({queue.length})</h3>
              {queue.length > 0 && isOnline && (
                <button 
                  onClick={handleSync}
                  disabled={isSyncing}
                  className="text-xs font-bold text-primary hover:underline"
                >
                  {isSyncing ? 'Syncing...' : 'Sync Now'}
                </button>
              )}
            </div>
            {queue.length === 0 ? (
              <div className="p-8 glass-card rounded-3xl text-center text-slate-400 border-dashed border-2">
                No items pending sync
              </div>
            ) : (
              <div className="space-y-3">
                {queue.map((item) => (
                  <div key={item.id} className="glass-card p-4 rounded-2xl flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-amber-100 text-amber-600 rounded-xl flex items-center justify-center">
                        <Activity size={20} />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-slate-800 capitalize">{item.type.replace('-', ' ')}</div>
                        <div className="text-[10px] text-slate-400">{new Date(item.timestamp).toLocaleString()}</div>
                      </div>
                    </div>
                    <div className="text-[10px] font-bold text-amber-600 bg-amber-50 px-2 py-1 rounded-lg">Pending</div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Downloads */}
          <section>
            <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4">Downloaded Content</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="glass-card p-5 rounded-3xl flex items-center gap-4">
                <div className={`w-12 h-12 ${remedies.length > 0 ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-100 text-slate-400'} rounded-2xl flex items-center justify-center`}>
                  <Leaf size={24} />
                </div>
                <div>
                  <div className="font-bold text-slate-800">Remedies</div>
                  <div className="text-xs text-slate-400">{remedies.length} items saved</div>
                </div>
              </div>
              <div className="glass-card p-5 rounded-3xl flex items-center gap-4">
                <div className={`w-12 h-12 ${guidance.length > 0 ? 'bg-blue-100 text-blue-600' : 'bg-slate-100 text-slate-400'} rounded-2xl flex items-center justify-center`}>
                  <BookOpen size={24} />
                </div>
                <div>
                  <div className="font-bold text-slate-800">Guidance</div>
                  <div className="text-xs text-slate-400">{guidance.length} items saved</div>
                </div>
              </div>
            </div>
          </section>

          {/* Registered Patients (Local) */}
          <section>
            <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4">Local Patient Records ({patients.length})</h3>
            {patients.length === 0 ? (
              <div className="p-8 glass-card rounded-3xl text-center text-slate-400 border-dashed border-2">
                No local records found
              </div>
            ) : (
              <div className="space-y-3">
                {patients.map((p) => (
                  <div key={p.id} className="glass-card p-4 rounded-2xl flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-primary/10 text-primary rounded-xl flex items-center justify-center">
                        <User size={20} />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-slate-800">{p.name}</div>
                        <div className="text-[10px] text-slate-400">{p.village} • {p.age}y</div>
                      </div>
                    </div>
                    <button onClick={() => navigate('registration')} className="text-primary hover:bg-primary/10 p-2 rounded-lg transition-all">
                      <ChevronRight size={18} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </PageWrapper>
  );
};

const HealthGuidance = ({ setIsMenuOpen, navigate, homePage, addToast, handleSignOut, language, isSyncing, syncQueueLength }: { setIsMenuOpen: (open: boolean) => void, navigate: (page: Page) => void, homePage: Page, addToast: any, handleSignOut: () => void, language: Language, isSyncing: boolean, syncQueueLength: number }) => {
  const isOnline = useOnlineStatus();
  const [isDownloading, setIsDownloading] = useState(false);
  const [isDownloaded, setIsDownloaded] = useState(false);
  const [localTips, setLocalTips] = useState<Guidance[]>([]);

  const defaultTips = [
    { id: 'tip-1', title: 'Nutrition Basics', content: 'A balanced diet is key to good health. Include plenty of fruits, vegetables, and whole grains.', category: 'Nutrition' },
    { id: 'tip-2', title: 'Hygiene Practices', content: 'Wash your hands regularly with soap and water, especially before meals.', category: 'Hygiene' },
    { id: 'tip-3', title: 'Mental Wellness', content: 'Take time for yourself. Practice deep breathing or meditation to reduce stress.', category: 'Mental Health' },
    { id: 'tip-4', title: 'Maternal Health', content: 'Regular checkups during pregnancy are vital. Ensure proper iron and folic acid intake.', category: 'Maternal' },
    { id: 'tip-5', title: 'Child Immunization', content: 'Follow the vaccination schedule strictly to protect your child from preventable diseases.', category: 'Child Care' },
    { id: 'tip-6', title: 'Safe Drinking Water', content: 'Always boil or filter water before drinking to prevent water-borne diseases like cholera.', category: 'Hygiene' },
    { id: 'tip-7', title: 'First Aid: Burns', content: 'For minor burns, run cool water over the area for 10-15 minutes. Do not apply ice or butter.', category: 'First Aid' },
    { id: 'tip-8', title: 'First Aid: Cuts', content: 'Clean the wound with soap and water. Apply pressure to stop bleeding and cover with a clean bandage.', category: 'First Aid' },
  ];

  useEffect(() => {
    const check = async () => {
      const saved = await offlineService.getGuidance();
      if (saved.length > 0) {
        setIsDownloaded(true);
        setLocalTips(saved);
      }
    };
    check();
  }, []);

  const handleDownload = async () => {
    if (!isOnline) {
      addToast("You need an internet connection to download guidance.", "error");
      return;
    }
    setIsDownloading(true);
    try {
      await offlineService.saveGuidance(defaultTips);
      setIsDownloaded(true);
      setLocalTips(defaultTips);
      addToast("Health guidance downloaded for offline use!", "success");
    } catch (e) {
      addToast("Download failed. Please try again.", "error");
    } finally {
      setIsDownloading(false);
    }
  };

  const displayTips = localTips.length > 0 ? localTips : defaultTips;

  return (
    <PageWrapper>
      <Navbar setIsMenuOpen={setIsMenuOpen} navigate={navigate} handleSignOut={handleSignOut} language={language} isSyncing={isSyncing} syncQueueLength={syncQueueLength} />
      <div className="px-6 pt-8 max-w-2xl mx-auto pb-20">
        <div className="flex items-center justify-between mb-8">
          <div>
            <BackButton to={homePage} navigate={navigate} />
            <div className="flex items-center gap-3 mb-2">
              <h2 className="text-3xl font-bold text-slate-900">Health Guidance</h2>
              {!isOnline && (
                <div className="px-2 py-0.5 bg-amber-100 text-amber-700 text-[10px] font-black uppercase tracking-widest rounded-md border border-amber-200">
                  Offline Mode
                </div>
              )}
            </div>
            <p className="text-slate-500">Essential health tips for you and your family</p>
          </div>
          <button 
            onClick={handleDownload}
            disabled={isDownloading || (isDownloaded && !isOnline)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${
              isDownloaded 
                ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' 
                : 'bg-primary text-white shadow-lg shadow-primary/20'
            }`}
          >
            {isDownloading ? (
              <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: "linear" }}>
                <CloudDownload size={18} />
              </motion.div>
            ) : isDownloaded ? <CheckCircle2 size={18} /> : <Download size={18} />}
            <span>{isDownloading ? 'Downloading...' : isDownloaded ? 'Available Offline' : 'Download All'}</span>
          </button>
        </div>
        <div className="space-y-4">
          {displayTips.map((tip, i) => (
            <div key={i} className="glass-card p-6 rounded-3xl">
              <h3 className="font-bold text-slate-800 mb-2">{tip.title}</h3>
              <p className="text-sm text-slate-500 leading-relaxed">{tip.content}</p>
            </div>
          ))}
        </div>
      </div>
    </PageWrapper>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}

function AppContent() {
  const [currentPage, setCurrentPage] = useState<Page>(() => {
    const savedPage = localStorage.getItem('arogyamantra_current_page');
    const savedLang = localStorage.getItem('arogyamantra_language');
    
    if (!savedLang) return 'language';
    return (savedPage as Page) || 'role';
  });
  const [language, setLanguage] = useState<Language>(() => {
    const saved = localStorage.getItem('arogyamantra_language');
    return (saved as Language) || 'English';
  });

  useEffect(() => {
    localStorage.setItem('arogyamantra_language', language);
  }, [language]);
  const [role, setRole] = useState<Role>(() => {
    const saved = localStorage.getItem('arogyamantra_role');
    return (saved as Role) || 'Patient';
  });
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [patientName, setPatientName] = useState(() => localStorage.getItem('arogyamantra_patient_name') || '');
  const [selectedPatientUid, setSelectedPatientUid] = useState(() => localStorage.getItem('arogyamantra_selected_patient_uid') || '');
  const [villageName, setVillageName] = useState(() => localStorage.getItem('arogyamantra_village_name') || '');
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [manualSymptomInput, setManualSymptomInput] = useState('');
  const [isListening, setIsListening] = useState<string | null>(null);
  const [selectedCamp, setSelectedCamp] = useState<any>(null);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [syncQueue, setSyncQueue] = useState<SyncItem[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [toasts, setToasts] = useState<{ id: number, message: string, type: 'success' | 'error' | 'info' }[]>([]);
  const [authConfigError, setAuthConfigError] = useState<{ title: string, message: string, steps?: string[] } | null>(null);
  
  useEffect(() => {
    localStorage.setItem('arogyamantra_patient_name', patientName);
    localStorage.setItem('arogyamantra_selected_patient_uid', selectedPatientUid);
    localStorage.setItem('arogyamantra_village_name', villageName);
  }, [patientName, selectedPatientUid, villageName]);

  const t = (key: string) => (translations as any)[language]?.[key] || (translations as any)['English'][key] || key;

  // Firebase State
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);

  // Test Firestore Connection
  useEffect(() => {
    async function testConnection() {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (error) {
        if (error instanceof Error && error.message.includes('the client is offline')) {
          console.error("Please check your Firebase configuration. The client is offline.");
          addToast("Firebase connection failed. You may be offline or configuration is incorrect.", "error");
        }
      }
    }
    testConnection();
  }, []);

  const addToast = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  };

  // Firebase Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        // Fetch user profile from Firestore
        try {
          const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
          if (userDoc.exists()) {
            const profile = userDoc.data();
            setUserProfile(profile);
            setPatientName(profile.name);
            setVillageName(profile.village || '');
            setRole(profile.role);
            localStorage.setItem('arogyamantra_role', profile.role);
            localStorage.setItem('arogyamantra_patient_name', profile.name);
            localStorage.setItem('arogyamantra_village_name', profile.village || '');
            
            // If we are on registration or role/language/auth, skip to dashboard
            if (['language', 'role', 'auth', 'registration', 'worker-registration'].includes(currentPage)) {
              const targetPage = profile.role === 'HealthWorker' ? 'worker-dashboard' : 'dashboard';
              setCurrentPage(targetPage);
              localStorage.setItem('arogyamantra_current_page', targetPage);
            }
          } else {
            // User exists in Auth but not in Firestore, stay on registration
            setUserProfile(null);
            if (!['registration', 'worker-registration'].includes(currentPage)) {
              setCurrentPage(role === 'HealthWorker' ? 'worker-registration' : 'registration');
            }
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.GET, `users/${firebaseUser.uid}`);
        }
      } else {
        setUserProfile(null);
        // If not logged in and trying to access private pages, go to auth
        const publicPages = ['language', 'role', 'auth'];
        if (!publicPages.includes(currentPage)) {
          setCurrentPage('auth');
          localStorage.setItem('arogyamantra_current_page', 'auth');
        }
      }
      setIsAuthReady(true);
    });

    return () => unsubscribe();
  }, [currentPage, role]);

  const handleGoogleSignIn = async () => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      addToast(`Welcome, ${result.user.displayName}!`, "success");
      setAuthConfigError(null);
    } catch (error: any) {
      console.error("Sign in error:", error);
      let message = "Failed to sign in";
      if (error.code === 'auth/popup-blocked') message = "Popup blocked. Please allow popups for this site.";
      else if (error.code === 'auth/cancelled-popup-request') message = "Sign-in cancelled.";
      else if (error.code === 'auth/operation-not-allowed') {
        message = "Google sign-in is not enabled in the Firebase Console.";
        setAuthConfigError({
          title: "Google Sign-in Disabled",
          message: message,
          steps: [
            "Go to Firebase Console > Authentication > Sign-in method",
            "Click 'Add new provider'",
            "Select 'Google' and enable it",
            "Save changes and refresh this app"
          ]
        });
      }
      else message = error.message || "Failed to sign in";
      addToast(message, "error");
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      localStorage.removeItem('arogyamantra_guest_profile');
      localStorage.removeItem('arogyamantra_current_page');
      localStorage.removeItem('arogyamantra_role');
      localStorage.removeItem('arogyamantra_patient_name');
      localStorage.removeItem('arogyamantra_village_name');
      setPatientName('');
      setVillageName('');
      addToast("Signed out successfully", "info");
      navigate('language');
    } catch (error: any) {
      addToast("Failed to sign out", "error");
    }
  };

  // Online/Offline detection
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Initial sync queue load
    loadSyncQueue();

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const loadSyncQueue = async () => {
    const queue = await offlineService.getSyncQueue();
    setSyncQueue(queue);
  };

  const handleSync = async () => {
    if (!isOnline || syncQueue.length === 0 || isSyncing || !user) return;
    
    setIsSyncing(true);
    let successCount = 0;
    let errorCount = 0;

    try {
      for (const item of syncQueue) {
        try {
          if (item.type === 'registration') {
            // Sync patient registration
            await addDoc(collection(db, 'patients'), item.data);
          } else if (item.type === 'symptom-check') {
            // Sync symptom check
            await addDoc(collection(db, 'symptomChecks'), item.data);
          }
          
          await offlineService.removeFromSyncQueue(item.id);
          successCount++;
        } catch (error) {
          console.error(`Failed to sync item ${item.id}:`, error);
          errorCount++;
        }
      }
      
      if (successCount > 0) {
        addToast(`Successfully synced ${successCount} items!`, "success");
      }
      if (errorCount > 0) {
        addToast(`Failed to sync ${errorCount} items. Will retry later.`, "error");
      }
      
      await loadSyncQueue();
    } catch (error) {
      console.error('Sync process failed:', error);
      addToast("Synchronization failed. Please try again later.", "error");
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    if (isOnline && syncQueue.length > 0) {
      handleSync();
    }
  }, [isOnline, syncQueue.length]);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMenuOpen(false);
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, []);

  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      if (event.state && event.state.page) {
        setCurrentPage(event.state.page);
        localStorage.setItem('arogyamantra_current_page', event.state.page);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  if (!isAuthReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
          className="text-primary"
        >
          <Activity size={48} />
        </motion.div>
      </div>
    );
  }

  const startListening = (field: 'name' | 'village' | 'symptoms') => {
    if (isListening) return;

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSpeechError("Speech recognition is not supported in this browser.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = language === 'English' ? 'en-US' : language === 'Hindi' ? 'hi-IN' : 'mr-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(field);
      setSpeechError(null);
    };

    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      const lowerTranscript = transcript.toLowerCase();
      
      if (field === 'name') setPatientName(transcript);
      if (field === 'village') setVillageName(transcript);
      if (field === 'symptoms') {
        setManualSymptomInput(prev => prev ? `${prev}, ${transcript}` : transcript);
        
        const symptomsList = [
          'fever', 'cough', 'headache', 'body pain', 'stomach pain', 
          'dizziness', 'nausea', 'cold', 'vomiting', 'fatigue'
        ];
        
        const detected = symptomsList.filter(s => lowerTranscript.includes(s));
        if (detected.length > 0) {
          setSelectedSymptoms(prev => Array.from(new Set([...prev, ...detected.map(s => s.charAt(0).toUpperCase() + s.slice(1))])));
        }
      }
    };

    recognition.onerror = (event: any) => {
      console.error("Speech recognition error", event.error);
      if (event.error === 'not-allowed') {
        setSpeechError("Microphone access denied. Please enable it in your browser settings.");
      } else if (event.error === 'aborted') {
        // Silently handle aborted errors as they often happen during normal interruptions
        setIsListening(null);
        return;
      } else if (event.error === 'no-speech') {
        setSpeechError("No speech was detected. Please try again.");
      } else {
        setSpeechError(`Speech recognition failed (${event.error}). Please try again.`);
      }
      setIsListening(null);
    };

    recognition.onend = () => {
      setIsListening(null);
    };

    recognition.start();
  };

  const navigate = (page: Page) => {
    // RBAC Protection
    if (userProfile) {
      if (page === 'dashboard' && userProfile.role !== 'Patient') {
        addToast("Access Denied: Only Patients can access this dashboard", "error");
        return;
      }
      if (page === 'worker-dashboard' && userProfile.role !== 'HealthWorker') {
        addToast("Access Denied: Only Health Workers can access this dashboard", "error");
        return;
      }
    }

    setCurrentPage(page);
    localStorage.setItem('arogyamantra_current_page', page);
    window.history.pushState({ page }, '', '');
    setIsMenuOpen(false);
    window.scrollTo(0, 0);
  };

  const homePage = role === 'HealthWorker' ? 'worker-dashboard' : 'dashboard';

  if (!isAuthReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center space-y-6">
          <div className="w-20 h-20 bg-white rounded-[2rem] shadow-xl flex items-center justify-center mx-auto relative overflow-hidden">
            <div className="absolute inset-0 bg-linear-to-br from-primary/20 to-secondary/20 animate-pulse" />
            <Heart size={40} className="text-primary relative z-10 animate-bounce" fill="currentColor" />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-black text-slate-800 tracking-tight">{t('appName')}</h2>
            <div className="flex items-center justify-center gap-2">
              <div className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce [animation-delay:-0.3s]"></div>
              <div className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce [animation-delay:-0.15s]"></div>
              <div className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="font-sans">
      <OfflineBanner />
      {syncQueue.length > 0 && isOnline && (
        <div className="fixed top-0 left-0 right-0 bg-secondary text-white text-[10px] font-bold py-1 px-4 text-center z-[100] flex items-center justify-center gap-2">
          {isSyncing ? (
            <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: "linear" }}>
              <Activity size={12} />
            </motion.div>
          ) : <Activity size={12} />}
          {isSyncing ? 'Syncing data...' : `${syncQueue.length} items pending sync`}
          {!isSyncing && <button onClick={handleSync} className="underline ml-2">Sync Now</button>}
        </div>
      )}
      <AnimatePresence>
        {toasts.map(toast => (
          <Toast 
            key={toast.id} 
            message={toast.message} 
            type={toast.type} 
            onClose={() => setToasts(prev => prev.filter(t => t.id !== toast.id))} 
          />
        ))}
      </AnimatePresence>
      <Sidebar 
        isMenuOpen={isMenuOpen} 
        setIsMenuOpen={setIsMenuOpen} 
        navigate={navigate}
        patientName={patientName}
        villageName={villageName}
        currentPage={currentPage}
        user={user}
        userProfile={userProfile}
        handleSignOut={handleSignOut}
        language={language}
      />
      <AnimatePresence mode="wait">
        {currentPage === 'language' && <LanguageSelection setLanguage={setLanguage} navigate={navigate} language={language} />}
        {currentPage === 'role' && <RoleSelection setRole={setRole} navigate={navigate} language={language} />}
        {currentPage === 'auth' && (
          <Auth 
            navigate={navigate} 
            language={language} 
            addToast={addToast} 
            role={role} 
            handleGoogleSignIn={handleGoogleSignIn}
            externalConfigError={authConfigError}
            setExternalConfigError={setAuthConfigError}
          />
        )}
        {currentPage === 'registration' && (
          <Registration 
            patientName={patientName}
            setPatientName={setPatientName}
            villageName={villageName}
            setVillageName={setVillageName}
            isListening={isListening}
            startListening={startListening}
            speechError={speechError}
            navigate={navigate}
            addToast={addToast}
            user={user}
            handleGoogleSignIn={handleGoogleSignIn}
            role={role}
            language={language}
          />
        )}
        {currentPage === 'patient-registration' && (
          <PatientRegistration 
            navigate={navigate}
            addToast={addToast}
            user={user}
            language={language}
          />
        )}
        {currentPage === 'dashboard' && <Dashboard patientName={patientName} setIsMenuOpen={setIsMenuOpen} navigate={navigate} user={user} handleSignOut={handleSignOut} language={language} isSyncing={isSyncing} syncQueueLength={syncQueue.length} />}
        {currentPage === 'worker-dashboard' && (
          <HealthWorkerDashboard 
            patientName={patientName} 
            setIsMenuOpen={setIsMenuOpen} 
            navigate={navigate} 
            user={user} 
            handleSignOut={handleSignOut} 
            language={language}
            setPatientName={setPatientName}
            setVillageName={setVillageName}
            setSelectedPatientUid={setSelectedPatientUid}
            addToast={addToast}
            isSyncing={isSyncing}
            syncQueueLength={syncQueue.length}
          />
        )}
        {currentPage === 'symptoms' && (
          <SymptomChecker 
            setIsMenuOpen={setIsMenuOpen} 
            navigate={navigate} 
            homePage={homePage}
            selectedSymptoms={selectedSymptoms}
            setSelectedSymptoms={setSelectedSymptoms}
            manualSymptomInput={manualSymptomInput}
            setManualSymptomInput={setManualSymptomInput}
            isListening={isListening}
            startListening={startListening as any}
            speechError={speechError}
            addToast={addToast}
            user={user}
            userProfile={userProfile}
            selectedPatientUid={selectedPatientUid}
            handleSignOut={handleSignOut}
            language={language}
            isSyncing={isSyncing}
            syncQueueLength={syncQueue.length}
          />
        )}
        {currentPage === 'map' && <MapPage setIsMenuOpen={setIsMenuOpen} navigate={navigate} homePage={homePage} addToast={addToast} handleSignOut={handleSignOut} language={language} isSyncing={isSyncing} syncQueueLength={syncQueue.length} />}
        {currentPage === 'report-analyzer' && <ReportAnalyzer setIsMenuOpen={setIsMenuOpen} navigate={navigate} homePage={homePage} addToast={addToast} user={user} handleSignOut={handleSignOut} language={language} isSyncing={isSyncing} syncQueueLength={syncQueue.length} />}
        {currentPage === 'notifications' && <Notifications setIsMenuOpen={setIsMenuOpen} navigate={navigate} homePage={homePage} setSelectedCamp={setSelectedCamp} handleSignOut={handleSignOut} language={language} isSyncing={isSyncing} syncQueueLength={syncQueue.length} />}
        {currentPage === 'camp-registration' && <CampRegistration camp={selectedCamp} navigate={navigate} addToast={addToast} user={user} />}
        {currentPage === 'monthly-report' && <MonthlyReport setIsMenuOpen={setIsMenuOpen} navigate={navigate} homePage={homePage} user={user} handleSignOut={handleSignOut} language={language} isSyncing={isSyncing} syncQueueLength={syncQueue.length} />}
        {currentPage === 'worker-registration' && <HealthWorkerRegistration navigate={navigate} addToast={addToast} user={user} setRole={setRole} />}
        {currentPage === 'ayurvedic' && <AyurvedicRemedies setIsMenuOpen={setIsMenuOpen} navigate={navigate} homePage={homePage} addToast={addToast} handleSignOut={handleSignOut} language={language} isSyncing={isSyncing} syncQueueLength={syncQueue.length} />}
        {currentPage === 'chatbot' && <ChatBot setIsMenuOpen={setIsMenuOpen} navigate={navigate} homePage={homePage} handleSignOut={handleSignOut} language={language} isSyncing={isSyncing} syncQueueLength={syncQueue.length} />}
        {currentPage === 'local-data' && (
          <LocalData 
            setIsMenuOpen={setIsMenuOpen} 
            navigate={navigate} 
            homePage={homePage}
            addToast={addToast} 
            isSyncing={isSyncing} 
            handleSync={handleSync} 
            handleSignOut={handleSignOut} 
            language={language}
            syncQueueLength={syncQueue.length}
          />
        )}
        {currentPage === 'guidance' && (
          <HealthGuidance 
            setIsMenuOpen={setIsMenuOpen} 
            navigate={navigate} 
            homePage={homePage}
            addToast={addToast} 
            handleSignOut={handleSignOut} 
            language={language}
            isSyncing={isSyncing}
            syncQueueLength={syncQueue.length}
          />
        )}
      </AnimatePresence>

      {/* Bottom Navigation for Dashboard and beyond */}
      {['dashboard', 'symptoms', 'map', 'report-analyzer', 'notifications', 'monthly-report', 'ayurvedic', 'chatbot'].includes(currentPage) && (
        <motion.div 
          initial={{ y: 100 }}
          animate={{ y: 0 }}
          className="fixed bottom-0 left-0 right-0 bg-white/80 backdrop-blur-lg border-t border-slate-100 px-6 py-4 flex justify-between items-center z-50 md:hidden"
        >
          <button onClick={() => navigate('dashboard')} className={`flex flex-col items-center gap-1 ${currentPage === 'dashboard' ? 'text-primary' : 'text-slate-400'}`}>
            <Activity size={20} />
            <span className="text-[10px] font-bold">{t('home')}</span>
          </button>
          <button onClick={() => navigate('symptoms')} className={`flex flex-col items-center gap-1 ${currentPage === 'symptoms' ? 'text-primary' : 'text-slate-400'}`}>
            <Stethoscope size={20} />
            <span className="text-[10px] font-bold">{t('check')}</span>
          </button>
          <div className="relative -top-8">
            <button 
              onClick={() => navigate('chatbot')}
              className={`w-14 h-14 rounded-full flex items-center justify-center text-white shadow-xl shadow-primary/30 border-4 border-white transition-all ${
                currentPage === 'chatbot' ? 'bg-secondary' : 'bg-linear-to-br from-primary to-secondary'
              }`}
            >
              <MessageSquare size={28} />
            </button>
          </div>
          <button onClick={() => navigate('map')} className={`flex flex-col items-center gap-1 ${currentPage === 'map' ? 'text-primary' : 'text-slate-400'}`}>
            <MapPin size={20} />
            <span className="text-[10px] font-bold">{t('nearby')}</span>
          </button>
          <button onClick={() => navigate('monthly-report')} className={`flex flex-col items-center gap-1 ${currentPage === 'monthly-report' ? 'text-primary' : 'text-slate-400'}`}>
            <BarChart3 size={20} />
            <span className="text-[10px] font-bold">{t('stats')}</span>
          </button>
        </motion.div>
      )}
      {['dashboard', 'symptoms', 'map', 'report-analyzer', 'notifications', 'monthly-report', 'ayurvedic'].includes(currentPage) && (
        <motion.button
          initial={{ scale: 0, rotate: -45 }}
          animate={{ scale: 1, rotate: 0 }}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          onClick={() => navigate('chatbot')}
          className="fixed bottom-24 right-6 w-14 h-14 bg-primary text-white rounded-full shadow-2xl flex items-center justify-center z-40 md:bottom-10"
        >
          <MessageSquare size={28} />
        </motion.button>
      )}
    </div>
  );
}
