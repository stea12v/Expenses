import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Mail, 
  Lock, 
  User, 
  ArrowRight, 
  ArrowUpRight,
  Github, 
  Chrome, 
  Loader2,
  AlertCircle,
  ChevronLeft,
  Apple,
  Wallet,
  Coins,
  Sparkles,
  Banknote,
  CreditCard,
  TrendingUp
} from 'lucide-react';
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  updateProfile,
  sendEmailVerification
} from 'firebase/auth';
import { auth, signInWithGoogle, db } from '../lib/firebase';
import { doc, setDoc, serverTimestamp, collection, addDoc } from 'firebase/firestore';
import { useTranslation } from 'react-i18next';
import { toTitleCase } from '../lib/utils';

type AuthMode = 'onboarding' | 'login' | 'signup' | 'verify-email';

interface AuthPageProps {
  initialMode?: AuthMode;
}

export const AuthPage: React.FC<AuthPageProps> = ({ initialMode = 'onboarding' }) => {
  const { t } = useTranslation();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      if (mode === 'signup') {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;
        
        await updateProfile(user, { displayName: name });
        
        // Create user document
        await setDoc(doc(db, 'users', user.uid), {
          uid: user.uid,
          displayName: name,
          email: user.email,
          createdAt: serverTimestamp(),
        });
        
        // Send verification email
        await sendEmailVerification(user);
        setMode('verify-email');
      } else {
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        if (!userCredential.user.emailVerified) {
          setMode('verify-email');
        }
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'An error occurred during authentication');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const userCredential = await signInWithGoogle();
      const user = userCredential.user;
      
      // Check if it's a new user to create doc
      const userDoc = doc(db, 'users', user.uid);
      await setDoc(userDoc, {
        uid: user.uid,
        displayName: user.displayName,
        email: user.email,
        lastLogin: serverTimestamp(),
      }, { merge: true });

      if (!user.emailVerified) {
        await sendEmailVerification(user);
        setMode('verify-email');
      }
    } catch (err: any) {
      setError(err.message || 'Google sign-in failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {/* Global SVG Filters for Realistic Glass and 3D Effects */}
      <svg className="absolute w-0 h-0 pointer-events-none">
        <defs>
          {/* Realistic Glass Surface with Refraction and Highlights */}
          <filter id="realistic-glass" x="-50%" y="-50%" width="200%" height="200%">
            {/* Specular highlights for glass surface - Softened */}
            <feGaussianBlur in="SourceAlpha" stdDeviation="0.5" result="blur" />
            <feSpecularLighting in="blur" surfaceScale="5" specularConstant="0.8" specularExponent="120" lightingColor="#ffffff" result="specOut">
              <fePointLight x="-100" y="-100" z="200" />
            </feSpecularLighting>
            <feComposite in="specOut" in2="SourceAlpha" operator="in" result="specOut" />
            
            {/* Edge highlight for glass thickness - Softened */}
            <feSpecularLighting in="blur" surfaceScale="5" specularConstant="0.5" specularExponent="40" lightingColor="#e0f2fe" result="specOut2">
              <fePointLight x="100" y="100" z="50" />
            </feSpecularLighting>
            <feComposite in="specOut2" in2="SourceAlpha" operator="in" result="specOut2" />
            
            <feMerge>
              <feMergeNode in="SourceGraphic" />
              <feMergeNode in="specOut" />
              <feMergeNode in="specOut2" />
            </feMerge>
          </filter>

          {/* Frosted Glass Texture */}
          <filter id="glass-noise">
            <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="4" result="noise" />
            <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.05 0" />
          </filter>

          {/* Glass Depth/Shadow Filter */}
          <filter id="glass-depth" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur in="SourceAlpha" stdDeviation="4" result="blur" />
            <feOffset dx="2" dy="2" result="offset" />
            <feComposite in="SourceAlpha" in2="offset" operator="out" result="innerShadow" />
            <feFlood floodColor="white" floodOpacity="0.2" result="color" />
            <feComposite in="color" in2="innerShadow" operator="in" result="finalShadow" />
            <feMerge>
              <feMergeNode in="finalShadow" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          {/* Background Noise Filter - Increased Intensity */}
          <filter id="bg-noise">
            <feTurbulence type="fractalNoise" baseFrequency="0.55" numOctaves="4" stitchTiles="stitch" />
            <feColorMatrix type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.15 0" />
          </filter>
          {/* Premium Mascot Material Filter (Apple-like Plastic/Glass) */}
          <filter id="mascot-material" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur in="SourceAlpha" stdDeviation="0.5" result="blur" />
            {/* Soft Studio Lighting */}
            <feSpecularLighting in="blur" surfaceScale="5" specularConstant="1.2" specularExponent="60" lightingColor="#ffffff" result="spec1">
              <fePointLight x="-40" y="-40" z="150" />
            </feSpecularLighting>
            {/* Subtle Rim Light for Definition */}
            <feSpecularLighting in="blur" surfaceScale="5" specularConstant="0.8" specularExponent="30" lightingColor="#e0f2fe" result="spec2">
              <fePointLight x="60" y="60" z="80" />
            </feSpecularLighting>
            <feComposite in="spec1" in2="SourceAlpha" operator="in" result="spec1" />
            <feComposite in="spec2" in2="SourceAlpha" operator="in" result="spec2" />
            <feMerge>
              <feMergeNode in="SourceGraphic" />
              <feMergeNode in="spec1" />
              <feMergeNode in="spec2" />
            </feMerge>
          </filter>

          {/* Eye Glow Filter */}
          <filter id="eye-glow" x="-100%" y="-100%" width="300%" height="300%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
      </svg>

      {mode === 'onboarding' && (
        <div className="min-h-screen w-full bg-[#0b0b0b] flex flex-col lg:flex-row overflow-hidden relative font-sans">
          {/* Background Image Layer */}
          <div className="absolute inset-0 z-0">
            <img 
              src="/Background-login2.jpg" 
              alt="Background" 
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
          
          {/* Left/Content Side */}
          <div className="flex-1 flex flex-col justify-center p-8 sm:p-12 lg:p-20 relative z-10">
            <div className="flex flex-col gap-[45px] w-full max-w-xl">
              <div className="flex items-center">
                <div className="w-14 h-14">
                  <img src="/icons/192x192.png" alt="SPENDLY Logo" className="w-full h-full object-contain" />
                </div>
              </div>

              <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, ease: "easeOut" }}
                className="space-y-8"
              >
                <div className="space-y-4">
                  <h2 className="text-[44px] sm:text-[56px] lg:text-[72px] font-bold text-white leading-[1] tracking-tight whitespace-pre-line">
                    {'Make Your\nFinances Move'}
                  </h2>
                  
                  <p className="text-lg lg:text-xl text-white/60 max-w-[400px] leading-relaxed">
                    {'Join the fastest and cheapest transaction ever empowered by advanced AI insights.'}
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <button 
                      onClick={() => setMode('signup')}
                      className="h-14 flex-1 sm:flex-none sm:min-w-[220px] bg-white text-black rounded-full font-bold text-lg flex items-center justify-between px-8 hover:scale-[1.02] transition-all active:scale-95 shadow-[0_15px_35px_rgba(255,255,255,0.1)]"
                    >
                      <span>{'Get started'}</span>
                      <ArrowUpRight className="w-5 h-5 stroke-[2.5]" />
                    </button>

                    <button 
                      onClick={handleGoogleSignIn}
                      className="h-14 w-14 rounded-full border border-white/10 bg-white/5 backdrop-blur-2xl flex items-center justify-center hover:bg-white/10 transition-all active:scale-90 shrink-0"
                    >
                      <img src="https://www.gstatic.com/images/branding/googleg/1x/googleg_standard_color_128dp.png" alt="Google" className="w-6 h-6" referrerPolicy="no-referrer" />
                    </button>
                  </div>

                  <div className="text-[12px] tracking-widest font-bold text-white/30">
                    <button onClick={() => setMode('login')} className="hover:text-white transition-colors">
                      {toTitleCase('Already have an account? Sign in')}
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
            
            <div className="hidden lg:block">
              {/* Optional Footer content */}
            </div>
          </div>

          {/* Right Side / Decoration (Desktop Only) */}
          <div className="hidden lg:flex flex-1 relative items-center justify-center">
             <div className="absolute inset-0 bg-gradient-to-l from-[#00f0c5]/5 to-transparent" />
             <div className="relative z-10 w-[80%] aspect-square premium-glass-card !bg-white/[0.02] !border-white/5 flex items-center justify-center">
                <div className="relative">
                  <motion.div 
                    animate={{ rotate: 360 }}
                    transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
                    className="w-64 h-64 border-2 border-dashed border-[#00f0c5]/20 rounded-full"
                  />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Sparkles className="w-24 h-24 text-[#00f0c5] opacity-50" />
                  </div>
                </div>
             </div>
          </div>
        </div>
      )}

      {mode === 'verify-email' && (
        <div className="h-screen w-screen bg-[#0b0b0b] flex items-center justify-center p-6 overflow-hidden relative">
          {/* Background Image Layer */}
          <div className="absolute inset-0 z-0">
            <img 
              src="/Background-login2.jpg" 
              alt="Background" 
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
          
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full max-w-md relative z-10 scale-[0.9] py-8"
          >
            <div className="premium-glass-card p-8 md:p-10 !rounded-[40px] border border-white/10 shadow-2xl">
              <div className="flex flex-col items-center mb-8">
                <div className="w-16 h-16 bg-[#00f0c5]/10 rounded-2xl flex items-center justify-center mb-4 border border-[#00f0c5]/20">
                  <Mail className="w-8 h-8 text-[#00f0c5]" />
                </div>
                <h1 className="text-3xl font-bold text-white tracking-tight text-center">
                  {toTitleCase('Verify Your Email')}
                </h1>
                <p className="text-white/40 text-sm mt-4 text-center leading-relaxed">
                  {`We've sent a verification link to ${auth.currentUser?.email}. Please check your email to activate your account.`}
                </p>
              </div>

              <div className="space-y-4">
                <button
                  onClick={async () => {
                    if (auth.currentUser) {
                      await auth.currentUser.reload();
                      window.location.reload();
                    }
                  }}
                  className="w-full bg-[#00f0c5] text-black font-bold py-4 rounded-2xl hover:brightness-110 transition-all active:scale-[0.98] flex items-center justify-center gap-2 uppercase tracking-widest text-sm shadow-[0_10px_30px_rgba(0,240,197,0.2)]"
                >
                  I have verified
                </button>
                
                <button
                  onClick={async () => {
                    if (auth.currentUser) {
                      await sendEmailVerification(auth.currentUser);
                      setError('Verification link resent');
                    }
                  }}
                  className="w-full bg-white/5 border border-white/10 text-white font-bold py-4 rounded-2xl hover:bg-white/10 transition-all active:scale-[0.98]"
                >
                  Resend Link
                </button>

                <button
                  onClick={() => auth.signOut()}
                  className="w-full text-white/40 hover:text-white text-sm font-medium transition-colors py-2"
                >
                  Sign Out
                </button>
              </div>

              {error && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="mt-6 flex items-center gap-2 p-4 bg-[#00f0c5]/10 border border-[#00f0c5]/20 rounded-2xl text-[#00f0c5] text-xs"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <p>{error}</p>
                </motion.div>
              )}
            </div>
          </motion.div>
        </div>
      )}

      {(mode === 'login' || mode === 'signup') && (
        <div className="h-screen w-screen bg-[#0b0b0b] flex items-center justify-center p-4 overflow-hidden relative">
          {/* Background Image Layer */}
          <div className="absolute inset-0 z-0">
            <img 
              src="/Background-login2.jpg" 
              alt="Background" 
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
          
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full max-w-md relative z-10 px-4"
          >
            <button 
              onClick={() => setMode('onboarding')}
              className="absolute -top-10 left-4 flex items-center gap-2 text-white/40 hover:text-white transition-colors text-sm font-bold"
            >
              <ChevronLeft className="w-4 h-4" />
              {t('cancel')}
            </button>

            <div className="premium-glass-card p-4 sm:p-8 !rounded-[24px] border border-white/10 shadow-2xl">
              <div className="flex flex-col items-center mb-4">
                <div className="w-14 h-14 mb-2">
                  <img src="/icons/192x192.png" alt="SPENDLY Logo" className="w-full h-full object-contain filter drop-shadow-[0_0_15px_rgba(0,240,197,0.3)]" />
                </div>
                <h1 className="text-2xl font-bold text-white tracking-tight text-center">
                  {toTitleCase(mode === 'login' ? t('auth.welcomeBack') : t('auth.createAccount'))}
                </h1>
                <p className="text-white/40 text-xs mt-1 text-center">
                  {mode === 'login' 
                    ? t('auth.loginDesc') 
                    : t('auth.signupDesc')}
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-2">
                <AnimatePresence mode="wait">
                  {mode === 'signup' && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="space-y-1.5"
                    >
                      <label className="text-white/60 text-[9px] font-bold tracking-widest ml-2">{toTitleCase(t('auth.fullName'))}</label>
                      <div className="relative">
                        <User className="absolute left-4 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/20" />
                        <input
                          type="text"
                          required
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="John Doe"
                          className="w-full bg-white/5 border border-white/10 rounded-[32px] pl-11 pr-4 py-3 text-sm text-white focus:outline-none focus:border-[#00f0c5]/50 transition-all placeholder:text-white/10"
                        />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="space-y-1.5">
                  <label className="text-white/60 text-[9px] font-bold tracking-widest ml-2">{toTitleCase(t('auth.email'))}</label>
                  <div className="relative">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/20" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full bg-white/5 border border-white/10 rounded-[31px] pl-11 pr-4 py-3 text-sm text-white focus:outline-none focus:border-[#00f0c5]/50 transition-all placeholder:text-white/10"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-white/60 text-[9px] font-bold tracking-widest ml-2">{toTitleCase(t('auth.password'))}</label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/20" />
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-white/5 border border-white/10 rounded-[30px] pl-11 pr-4 py-3 text-sm text-white focus:outline-none focus:border-[#00f0c5]/50 transition-all placeholder:text-white/10"
                    />
                  </div>
                </div>

                {error && (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/20 rounded-2xl text-red-400 text-[10px]"
                  >
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <p>{error}</p>
                  </motion.div>
                )}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full bg-[#2d2d2d] text-white border-none font-bold py-3 rounded-[29px] hover:brightness-110 transition-all active:scale-[0.98] flex items-center justify-center gap-2 uppercase tracking-widest text-xs shadow-[0_10px_30px_rgba(0,0,0,0.2)] mt-2"
                >
                  {isLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      {mode === 'login' ? t('auth.signIn') : t('auth.createAccount')}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </form>

              <div className="relative my-4">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-white/5"></div>
                </div>
                <div className="relative flex justify-center text-[9px] tracking-[0.3em] font-bold">
                  <span className="bg-[#0a0a0a] px-3 text-white/20">{toTitleCase(t('auth.orContinue'))}</span>
                </div>
              </div>

              <button
                onClick={handleGoogleSignIn}
                disabled={isLoading}
                className="w-full bg-white/5 border border-white/10 text-white font-bold py-3 rounded-2xl hover:bg-white/10 transition-all active:scale-[0.98] flex items-center justify-center gap-3 text-sm"
              >
                <img 
                  src="https://www.gstatic.com/images/branding/googleg/1x/googleg_standard_color_128dp.png" 
                  alt="Google" 
                  className="w-5 h-5"
                  referrerPolicy="no-referrer"
                />
                <span>Google</span>
              </button>

              <div className="mt-4 text-center">
                <button
                  onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}
                  className="text-white/40 hover:text-white text-xs font-medium transition-colors"
                >
                  {mode === 'login' 
                    ? t('auth.noAccount') 
                    : t('auth.alreadyAccount')}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </>
  );
};
