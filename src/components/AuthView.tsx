import React, { useState, useEffect } from 'react';
import {
  loginWithGoogle,
  loginWithEmail,
  registerWithEmail,
  checkUserIdAvailability,
  generateSuggestedUserIds,
  fetchOrCreateUserProfile,
} from '../lib/firebase';
import { validateUserIdFormat } from '../utils/validation';
import {
  Sparkles,
  Mail,
  Lock,
  Cloud,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Loader2,
  User,
  AtSign,
} from 'lucide-react';

interface AuthViewProps {
  onSuccess?: () => void;
}

export const AuthView: React.FC<AuthViewProps> = ({ onSuccess }) => {
  const [isRegister, setIsRegister] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);

  // Step 1 state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Step 2 state (User ID & Name)
  const [userIdInput, setUserIdInput] = useState('');
  const [displayNameInput, setDisplayNameInput] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);

  // Validation & Availability states
  const [formatError, setFormatError] = useState<string | null>(null);
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  const [isAvailable, setIsAvailable] = useState<boolean | null>(null);

  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  // When moving to Step 2 in registration mode, generate suggestions
  useEffect(() => {
    if (isRegister && step === 2) {
      let isMounted = true;
      const loadSuggestions = async () => {
        setLoadingSuggestions(true);
        const seed = email.split('@')[0] || 'learner';
        const suggs = await generateSuggestedUserIds(seed);
        if (isMounted) {
          setSuggestions(suggs);
          if (suggs.length > 0 && !userIdInput) {
            setUserIdInput(suggs[0]);
          }
          if (!displayNameInput) {
            setDisplayNameInput(email.split('@')[0] || 'Learner');
          }
          setLoadingSuggestions(false);
        }
      };
      loadSuggestions();
      return () => {
        isMounted = false;
      };
    }
  }, [isRegister, step, email]);

  // Debounced User ID validation and live Firestore availability check
  useEffect(() => {
    if (isRegister && step === 2) {
      if (!userIdInput) {
        setFormatError('Please enter a User ID.');
        setIsAvailable(null);
        setCheckingAvailability(false);
        return;
      }

      // 1. Format Check
      const formatRes = validateUserIdFormat(userIdInput);
      if (!formatRes.isValid) {
        setFormatError(formatRes.error || 'Invalid User ID format.');
        setIsAvailable(null);
        setCheckingAvailability(false);
        return;
      }

      setFormatError(null);
      setCheckingAvailability(true);
      setIsAvailable(null);

      // 2. Debounced Firestore Check
      const handler = setTimeout(async () => {
        const avail = await checkUserIdAvailability(userIdInput);
        setIsAvailable(avail);
        setCheckingAvailability(false);
      }, 300);

      return () => clearTimeout(handler);
    }
  }, [userIdInput, isRegister, step]);

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setLoading(true);
    try {
      await loginWithGoogle();
      if (onSuccess) onSuccess();
    } catch (err: any) {
      console.error('Google sign in error:', err);
      setErrorMsg(err.message || 'Failed to sign in with Google.');
    } finally {
      setLoading(false);
    }
  };

  const handleProceedToStep2 = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setErrorMsg('Please fill in both email and password.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }
    setErrorMsg('');
    setStep(2);
  };

  const handleFinalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!isRegister) {
      // Login Flow
      if (!email.trim() || !password.trim()) {
        setErrorMsg('Please fill in both email and password.');
        return;
      }
      setLoading(true);
      try {
        await loginWithEmail(email.trim(), password.trim());
        if (onSuccess) onSuccess();
      } catch (err: any) {
        console.error('Login error:', err);
        let msg = 'Invalid email or password.';
        if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password') {
          msg = 'Invalid email or password.';
        }
        setErrorMsg(msg);
      } finally {
        setLoading(false);
      }
      return;
    }

    // Registration Flow (Step 2 Submission)
    if (formatError || !isAvailable || checkingAvailability || !userIdInput) {
      return;
    }

    setLoading(true);
    try {
      // 1. Create Auth User
      const userCred = await registerWithEmail(email.trim(), password.trim());
      
      // 2. Create User Profile with unique User ID and Display Name
      const finalName = displayNameInput.trim() || email.split('@')[0] || 'Learner';
      await fetchOrCreateUserProfile(userCred.user, userIdInput.trim().toLowerCase(), finalName);

      if (onSuccess) onSuccess();
    } catch (err: any) {
      console.error('Registration error:', err);
      let msg = err.message || 'Registration failed.';
      if (err.code === 'auth/email-already-in-use') {
        msg = 'This email address is already registered. Please sign in instead.';
        setStep(1);
      } else if (err.code === 'auth/weak-password') {
        msg = 'Password should be at least 6 characters long.';
        setStep(1);
      }
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  const isRegisterStep2Enabled =
    userIdInput.length > 0 &&
    !formatError &&
    isAvailable === true &&
    !checkingAvailability &&
    !loading;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-4">
      <div className="max-w-md w-full bg-white border-4 border-slate-200 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 relative overflow-hidden">
        {/* Top Header Badge */}
        <div className="text-center space-y-2">
          <div className="w-16 h-16 rounded-3xl bg-emerald-500 border-b-4 border-emerald-700 flex items-center justify-center text-white text-3xl mx-auto shadow-md">
            🦉
          </div>
          <h1 className="text-3xl font-black text-slate-800 tracking-tight">
            StudyPath AI
          </h1>
          <p className="text-slate-500 font-semibold text-sm">
            {isRegister
              ? step === 1
                ? 'Step 1 of 2: Create your account credentials'
                : 'Step 2 of 2: Choose your unique User ID'
              : 'Sign in to access your cloud-synced study courses.'}
          </p>
        </div>

        {/* Cloud Sync Feature Highlights */}
        {step === 1 && (
          <div className="bg-sky-50 border-2 border-sky-200 rounded-2xl p-3.5 flex items-center gap-3">
            <Cloud className="w-6 h-6 text-sky-600 shrink-0" />
            <div className="text-xs font-bold text-sky-900">
              Cloud Synced: Access your custom AI Duolingo courses, streaks, and find friends across devices.
            </div>
          </div>
        )}

        {/* Error Alert */}
        {errorMsg && (
          <div className="p-3.5 bg-rose-50 border-2 border-rose-300 rounded-2xl text-rose-700 font-bold text-xs flex items-center gap-2 animate-in fade-in duration-200">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* STEP 1 FORM (Sign in or Registration Step 1) */}
        {(!isRegister || step === 1) && (
          <>
            {/* Google Sign In Button */}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full py-3.5 px-4 bg-white hover:bg-slate-50 text-slate-700 font-black text-sm rounded-2xl border-2 border-slate-300 border-b-4 hover:border-slate-400 active:border-b-2 active:translate-y-0.5 transition-all cursor-pointer flex items-center justify-center gap-3 shadow-xs"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span>Continue with Google</span>
            </button>

            <div className="relative flex py-1 items-center">
              <div className="flex-grow border-t border-slate-200"></div>
              <span className="flex-shrink mx-4 text-xs font-black uppercase text-slate-400">
                or email
              </span>
              <div className="flex-grow border-t border-slate-200"></div>
            </div>

            <form
              onSubmit={isRegister ? handleProceedToStep2 : handleFinalSubmit}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-500 mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-5 h-5 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                    className="w-full pl-11 pr-4 py-3 rounded-2xl border-2 border-slate-200 font-bold text-slate-800 focus:outline-none focus:border-emerald-500 transition-all text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-500 mb-1">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-5 h-5 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    minLength={6}
                    className="w-full pl-11 pr-4 py-3 rounded-2xl border-2 border-slate-200 font-bold text-slate-800 focus:outline-none focus:border-emerald-500 transition-all text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-4 bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-300 text-white font-black text-base rounded-2xl border-b-4 border-emerald-700 active:border-b-0 active:translate-y-1 transition-all cursor-pointer shadow-lg uppercase tracking-wider flex items-center justify-center gap-2"
              >
                <span>
                  {isRegister ? 'NEXT: CHOOSE USER ID' : 'SIGN IN'}
                </span>
                <ArrowRight className="w-5 h-5" />
              </button>
            </form>
          </>
        )}

        {/* STEP 2 FORM (Registration User ID Setup) */}
        {isRegister && step === 2 && (
          <form onSubmit={handleFinalSubmit} className="space-y-5 animate-in slide-in-from-right duration-200">
            {/* Back to Step 1 Button */}
            <button
              type="button"
              onClick={() => setStep(1)}
              className="text-xs font-bold text-slate-500 hover:text-slate-800 flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to credentials</span>
            </button>

            {/* Suggestions Box */}
            <div className="bg-slate-50 border-2 border-slate-200 rounded-2xl p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs font-black uppercase text-slate-600 tracking-wide">
                <span>✨ Suggested Unique User IDs</span>
                {loadingSuggestions && (
                  <Loader2 className="w-3.5 h-3.5 text-emerald-600 animate-spin" />
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {suggestions.map((sugg) => (
                  <button
                    key={sugg}
                    type="button"
                    onClick={() => setUserIdInput(sugg)}
                    className={`px-3 py-1 rounded-xl font-mono text-xs font-bold border-2 transition-all cursor-pointer ${
                      userIdInput === sugg
                        ? 'bg-emerald-500 text-white border-emerald-700 shadow-xs'
                        : 'bg-white text-slate-700 border-slate-300 hover:border-emerald-400'
                    }`}
                  >
                    @{sugg}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom User ID Input */}
            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-slate-600 mb-1">
                Custom User ID
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-3.5 font-black text-slate-400 text-sm">
                  @
                </span>
                <input
                  type="text"
                  value={userIdInput}
                  onChange={(e) => setUserIdInput(e.target.value.toLowerCase().trim())}
                  placeholder="alex_99$"
                  required
                  className={`w-full pl-8 pr-10 py-3 rounded-2xl border-2 font-mono font-extrabold text-slate-800 text-sm focus:outline-none transition-all ${
                    formatError
                      ? 'border-rose-300 bg-rose-50/30'
                      : isAvailable === true
                      ? 'border-emerald-500 bg-emerald-50/20'
                      : isAvailable === false
                      ? 'border-rose-400 bg-rose-50/30'
                      : 'border-slate-300 focus:border-emerald-500'
                  }`}
                />

                {/* Status Indicator Icon */}
                <div className="absolute right-3.5 top-3.5 flex items-center">
                  {checkingAvailability && (
                    <Loader2 className="w-5 h-5 text-sky-500 animate-spin" />
                  )}
                  {!checkingAvailability && isAvailable === true && !formatError && (
                    <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                  )}
                  {!checkingAvailability && (isAvailable === false || formatError) && (
                    <XCircle className="w-5 h-5 text-rose-500" />
                  )}
                </div>
              </div>

              {/* Status Feedback */}
              <div className="mt-1.5 min-h-[20px] text-xs font-bold">
                {formatError && (
                  <span className="text-rose-600 flex items-center gap-1">
                    ⚠️ {formatError}
                  </span>
                )}
                {!formatError && checkingAvailability && (
                  <span className="text-sky-600 flex items-center gap-1">
                    ⏳ Verifying uniqueness...
                  </span>
                )}
                {!formatError && !checkingAvailability && isAvailable === true && (
                  <span className="text-emerald-600 flex items-center gap-1">
                    ✅ @{userIdInput} is unique & available!
                  </span>
                )}
                {!formatError && !checkingAvailability && isAvailable === false && (
                  <span className="text-rose-600 flex items-center gap-1">
                    ❌ @{userIdInput} is already taken.
                  </span>
                )}
              </div>

              <p className="text-[11px] text-slate-400 font-medium mt-1">
                Rules: Lower case letters only, numbers, allowed special chars (`_`, `$`). No white spaces.
              </p>
            </div>

            {/* Display Name Input */}
            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-slate-600 mb-1">
                Display Name
              </label>
              <div className="relative">
                <User className="w-5 h-5 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  value={displayNameInput}
                  onChange={(e) => setDisplayNameInput(e.target.value)}
                  placeholder="Your Full Name"
                  className="w-full pl-11 pr-4 py-3 rounded-2xl border-2 border-slate-200 font-bold text-slate-800 text-sm focus:outline-none focus:border-emerald-500 transition-all"
                />
              </div>
            </div>

            {/* Submit Register Button */}
            <button
              type="submit"
              disabled={!isRegisterStep2Enabled}
              className={`w-full py-4 text-white font-black text-sm uppercase tracking-wider rounded-2xl border-b-4 transition-all shadow-lg flex items-center justify-center gap-2 cursor-pointer ${
                isRegisterStep2Enabled
                  ? 'bg-emerald-500 hover:bg-emerald-400 border-emerald-700 active:border-b-0 active:translate-y-1'
                  : 'bg-slate-300 border-slate-400 text-slate-500 cursor-not-allowed'
              }`}
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>CREATING ACCOUNT...</span>
                </>
              ) : (
                <>
                  <span>CREATE ACCOUNT</span>
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          </form>
        )}

        {/* Mode Toggle */}
        <div className="text-center pt-2">
          <button
            type="button"
            onClick={() => {
              setIsRegister(!isRegister);
              setStep(1);
              setErrorMsg('');
            }}
            className="text-xs font-extrabold text-emerald-600 hover:text-emerald-700 hover:underline cursor-pointer"
          >
            {isRegister
              ? 'Already have an account? Sign In'
              : "Don't have an account? Register"}
          </button>
        </div>
      </div>
    </div>
  );
};
