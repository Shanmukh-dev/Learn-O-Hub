import React, { useState } from 'react';
import { MistakeRecord } from '../types';
import { X, CheckCircle2, XCircle, RotateCcw, Sparkles } from 'lucide-react';

interface PracticeMistakesModalProps {
  mistakes: MistakeRecord[];
  onRemoveMistake: (id: string) => void;
  onClose: () => void;
}

export const PracticeMistakesModal: React.FC<PracticeMistakesModalProps> = ({
  mistakes,
  onRemoveMistake,
  onClose,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedMcq, setSelectedMcq] = useState<string | null>(null);
  const [shortAnswerInput, setShortAnswerInput] = useState('');
  const [isAnswerChecked, setIsAnswerChecked] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);

  if (mistakes.length === 0) {
    return (
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl max-w-md w-full p-6 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center text-3xl mx-auto">
            🎉
          </div>
          <h3 className="text-2xl font-black text-slate-800">No Mistakes Queued!</h3>
          <p className="text-slate-500 text-sm font-medium">
            You’ve cleared all your past mistakes. Fantastic job!
          </p>
          <button
            onClick={onClose}
            className="w-full py-3 bg-emerald-500 text-white font-black rounded-2xl border-b-4 border-emerald-700"
          >
            RETURN TO APP
          </button>
        </div>
      </div>
    );
  }

  const current = mistakes[currentIndex] || mistakes[0];

  const handleCheck = () => {
    let right = false;
    if (current.questionType === 'mcq') {
      right = selectedMcq?.trim() === current.correctAnswer.trim();
    } else {
      const lower = shortAnswerInput.toLowerCase();
      const lowerCorrect = current.correctAnswer.toLowerCase();
      right = lower.includes(lowerCorrect.slice(0, 10)) || lowerInputMatches(lower, lowerCorrect);
    }

    setIsCorrect(right);
    setIsAnswerChecked(true);

    if (right) {
      onRemoveMistake(current.id);
    }
  };

  const lowerInputMatches = (input: string, correct: string) => {
    const words = correct.split(' ').filter((w) => w.length > 3);
    const matches = words.filter((w) => input.includes(w));
    return matches.length >= Math.max(1, Math.floor(words.length / 2));
  };

  const handleNext = () => {
    setIsAnswerChecked(false);
    setSelectedMcq(null);
    setShortAnswerInput('');

    if (currentIndex + 1 >= mistakes.length) {
      onClose();
    } else {
      setCurrentIndex((prev) => prev + 1);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 border-4 border-slate-200 shadow-2xl relative animate-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between mb-4">
          <span className="px-3 py-1 bg-purple-100 text-purple-700 font-black text-xs uppercase tracking-wider rounded-xl flex items-center gap-1">
            <RotateCcw className="w-3.5 h-3.5" />
            Mistakes Review ({currentIndex + 1}/{mistakes.length})
          </span>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <h3 className="text-xl font-black text-slate-800 mb-4">
          {current.questionPrompt}
        </h3>

        {/* Options */}
        {current.questionType === 'mcq' && current.options ? (
          <div className="space-y-2 mb-6">
            {current.options.map((opt, i) => (
              <button
                key={i}
                onClick={() => !isAnswerChecked && setSelectedMcq(opt)}
                disabled={isAnswerChecked}
                className={`w-full p-3.5 rounded-2xl border-2 font-bold text-left text-sm transition-all ${
                  selectedMcq === opt
                    ? 'bg-purple-50 border-purple-500 text-purple-800'
                    : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        ) : (
          <textarea
            value={shortAnswerInput}
            onChange={(e) => setShortAnswerInput(e.target.value)}
            disabled={isAnswerChecked}
            placeholder="Type your corrected response..."
            rows={3}
            className="w-full p-3.5 rounded-2xl border-2 border-slate-300 font-bold text-slate-800 mb-6"
          />
        )}

        {/* Checked Feedback */}
        {isAnswerChecked && (
          <div
            className={`p-4 rounded-2xl mb-6 font-bold text-sm ${
              isCorrect
                ? 'bg-emerald-100 text-emerald-900 border-2 border-emerald-300'
                : 'bg-rose-100 text-rose-900 border-2 border-rose-300'
            }`}
          >
            <div className="flex items-center gap-2 font-black text-base mb-1">
              {isCorrect ? (
                <>
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  Corrected! Mistake cleared from queue.
                </>
              ) : (
                <>
                  <XCircle className="w-5 h-5 text-rose-600" />
                  Not quite yet.
                </>
              )}
            </div>
            <div className="text-xs">Correct Answer: {current.correctAnswer}</div>
          </div>
        )}

        {isAnswerChecked ? (
          <button
            onClick={handleNext}
            className="w-full py-3.5 bg-emerald-500 text-white font-black rounded-2xl border-b-4 border-emerald-700 uppercase tracking-wider"
          >
            CONTINUE ({currentIndex + 1}/{mistakes.length})
          </button>
        ) : (
          <button
            onClick={handleCheck}
            disabled={
              (current.questionType === 'mcq' && !selectedMcq) ||
              (current.questionType === 'short_answer' && !shortAnswerInput.trim())
            }
            className="w-full py-3.5 bg-purple-600 hover:bg-purple-500 disabled:bg-slate-200 disabled:text-slate-400 text-white font-black rounded-2xl border-b-4 border-purple-800 uppercase tracking-wider"
          >
            CHECK CORRECTION
          </button>
        )}
      </div>
    </div>
  );
};
