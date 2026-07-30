import React, { useState, useEffect } from 'react';
import { validateUserIdFormat } from '../utils/validation';
import { checkUserIdAvailability, generateSuggestedUserIds } from '../lib/firebase';
import { Sparkles, CheckCircle2, XCircle, Loader2, User, AtSign, ArrowRight } from 'lucide-react';

interface OnboardingUserIdModalProps {
  currentEmail?: string;
  currentName?: string;
  currentUid?: string;
  onComplete: (userId: string, displayName: string) => Promise<void>;
}

export const OnboardingUserIdModal: React.FC<OnboardingUserIdModalProps> = ({
  currentEmail = '',
  currentName = '',
  currentUid,
  onComplete,
}) => {
  const [userIdInput, setUserIdInput] = useState('');
  const [displayNameInput, setDisplayNameInput] = useState(currentName || '');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(true);

  // Validation & Availability states
  const [formatError, setFormatError] = useState<string | null>(null);
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  const [isAvailable, setIsAvailable] = useState<boolean | null>(null);
  const [submitLoading, setSubmitLoading] = useState(false);

  // Load unique user ID suggestions on mount
  useEffect(() => {
    let isMounted = true;
    const fetchSuggestions = async () => {
      setLoadingSuggestions(true);
      const baseSeed = currentName || currentEmail.split('@')[0] || 'learner';
      const suggs = await generateSuggestedUserIds(baseSeed, currentUid);
      if (isMounted) {
        setSuggestions(suggs);
        if (suggs.length > 0 && !userIdInput) {
          // Auto fill first suggestion
          setUserIdInput(suggs[0]);
        }
        setLoadingSuggestions(false);
      }
    };
    fetchSuggestions();
    return () => {
      isMounted = false;
    };
  }, []);

  // Debounced format validation and live Firestore availability check
  useEffect(() => {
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

    // 2. Firestore Availability Check (300ms debounce)
    const handler = setTimeout(async () => {
      const avail = await checkUserIdAvailability(userIdInput, currentUid);
      setIsAvailable(avail);
      setCheckingAvailability(false);
    }, 300);

    return () => clearTimeout(handler);
  }, [userIdInput, currentUid]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formatError || !isAvailable || checkingAvailability || !userIdInput) return;

    setSubmitLoading(true);
    try {
      const finalName = displayNameInput.trim() || currentName || userIdInput;
      await onComplete(userIdInput.trim().toLowerCase(), finalName);
    } catch (err) {
      console.error('Error completing onboarding:', err);
    } finally {
      setSubmitLoading(false);
    }
  };

  const isButtonEnabled =
    userIdInput.length > 0 &&
    !formatError &&
    isAvailable === true &&
    !checkingAvailability &&
    !submitLoading;

  return (
    <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
      <div className="bg-white border-4 border-emerald-300 rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl space-y-6 relative overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Step Badge & Mascot */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-100 text-emerald-800 rounded-full font-black text-xs uppercase tracking-wider mb-1">
            <Sparkles className="w-4 h-4 text-emerald-600" />
            Step 2 of 2: Profile Setup
          </div>
          <h2 className="text-2xl font-black text-slate-800 tracking-tight">
            Choose Your Unique User ID
          </h2>
          <p className="text-xs text-slate-500 font-semibold">
            Your unique User ID lets friends search for and follow you on StudyPath.
          </p>
        </div>

        {/* Suggestions Section */}
        <div className="bg-slate-50 border-2 border-slate-200 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-black uppercase text-slate-600 tracking-wide">
            <span>✨ Suggested Unique IDs</span>
            {loadingSuggestions && <Loader2 className="w-3.5 h-3.5 text-emerald-600 animate-spin" />}
          </div>

          <div className="flex flex-wrap gap-2">
            {suggestions.map((sugg) => (
              <button
                key={sugg}
                type="button"
                onClick={() => setUserIdInput(sugg)}
                className={`px-3 py-1.5 rounded-xl font-mono text-xs font-bold border-2 transition-all cursor-pointer ${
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

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Custom User ID Input Field */}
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
                placeholder="e.g. alex_99$"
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

            {/* Validation Feedback Messages */}
            <div className="mt-1.5 min-h-[20px] text-xs font-bold">
              {formatError && (
                <span className="text-rose-600 flex items-center gap-1">
                  ⚠️ {formatError}
                </span>
              )}
              {!formatError && checkingAvailability && (
                <span className="text-sky-600 flex items-center gap-1">
                  ⏳ Checking availability in cloud database...
                </span>
              )}
              {!formatError && !checkingAvailability && isAvailable === true && (
                <span className="text-emerald-600 flex items-center gap-1">
                  ✅ @{userIdInput} is unique and available!
                </span>
              )}
              {!formatError && !checkingAvailability && isAvailable === false && (
                <span className="text-rose-600 flex items-center gap-1">
                  ❌ @{userIdInput} is already taken by another user.
                </span>
              )}
            </div>

            <p className="text-[11px] text-slate-400 font-medium mt-1">
              Rules: Lower case letters only, numbers, allowed special chars (`_`, `$`). No spaces.
            </p>
          </div>

          {/* Display Name Input Field */}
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

          {/* Submit Button */}
          <button
            type="submit"
            disabled={!isButtonEnabled}
            className={`w-full py-4 text-white font-black text-sm uppercase tracking-wider rounded-2xl border-b-4 transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer ${
              isButtonEnabled
                ? 'bg-emerald-500 hover:bg-emerald-400 border-emerald-700 active:border-b-0 active:translate-y-1'
                : 'bg-slate-300 border-slate-400 text-slate-500 cursor-not-allowed'
            }`}
          >
            {submitLoading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>SAVING PROFILE...</span>
              </>
            ) : (
              <>
                <span>COMPLETE REGISTRATION</span>
                <ArrowRight className="w-5 h-5" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
