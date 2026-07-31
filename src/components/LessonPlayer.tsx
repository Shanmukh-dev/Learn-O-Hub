import React, { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import { Lesson, Question, MistakeRecord } from '../types';
import {
  X,
  Heart,
  Sparkles,
  CheckCircle2,
  XCircle,
  HelpCircle,
  ArrowRight,
  Flame,
  Award,
  RotateCcw,
} from 'lucide-react';

function cleanDisplayText(str?: string, fallback: string = ''): string {
  if (!str) return fallback;
  if (/<<|\/Filter|\/FlateDecode|Length \d+|obj|endobj|\/MediaBox|\/ExtGState|\/Catalog|\/Pages|\/Font|\/Type/i.test(str)) {
    return fallback;
  }
  const cleaned = str.replace(/[^\x20-\x7E\n\r\t]/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned || fallback;
}

interface LessonPlayerProps {
  lesson: Lesson;
  onComplete: (score: number, xpEarned: number, mistakes: MistakeRecord[]) => void;
  onExit: () => void;
}

export const LessonPlayer: React.FC<LessonPlayerProps> = ({
  lesson,
  onComplete,
  onExit,
}) => {
  // Combine cards and questions into sequential steps
  const totalCards = lesson.cards.length;
  const totalQuestions = lesson.questions.length;
  const totalSteps = totalCards + totalQuestions;

  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [selectedMcqOption, setSelectedMcqOption] = useState<number | null>(null);
  const [shortAnswerInput, setShortAnswerInput] = useState('');

  const [isAnswerChecked, setIsAnswerChecked] = useState(false);
  const [isCorrectAnswer, setIsCorrectAnswer] = useState(false);
  const [answerFeedback, setAnswerFeedback] = useState('');
  const [isGrading, setIsGrading] = useState(false);

  const [hearts, setHearts] = useState(5);
  const [mistakesList, setMistakesList] = useState<MistakeRecord[]>([]);
  const [correctAnswersCount, setCorrectAnswersCount] = useState(0);
  const [isFinished, setIsFinished] = useState(false);

  // Trigger confetti on completion
  useEffect(() => {
    if (isFinished) {
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#58cc02', '#1cb0f6', '#ffc800', '#ff4b4b', '#ce82ff'],
      });
    }
  }, [isFinished]);

  const currentCard = currentStepIndex < totalCards ? lesson.cards[currentStepIndex] : null;
  const currentQuestionIndex = currentStepIndex - totalCards;
  const currentQuestion =
    currentQuestionIndex >= 0 && currentQuestionIndex < totalQuestions
      ? lesson.questions[currentQuestionIndex]
      : null;

  const progressPercent = Math.round(((currentStepIndex + (isFinished ? 1 : 0)) / totalSteps) * 100);

  // Helper to resolve true correct answer index
  const getResolvedCorrectAnswerIndex = (q: any): number => {
    if (!q || !q.options || q.options.length === 0) return 0;

    // 1. Check if correctAnswerText or correctAnswer is provided
    const targetText = (q.correctAnswerText || q.correctAnswer || '').trim().toLowerCase();
    if (targetText) {
      const foundIdx = q.options.findIndex(
        (opt: string) => opt.trim().toLowerCase() === targetText
      );
      if (foundIdx !== -1) return foundIdx;

      const partialIdx = q.options.findIndex(
        (opt: string) =>
          opt.trim().toLowerCase().includes(targetText) ||
          targetText.includes(opt.trim().toLowerCase())
      );
      if (partialIdx !== -1) return partialIdx;
    }

    // 2. Check if explanation contains exact text of one of the options
    if (q.explanation) {
      const expLower = q.explanation.toLowerCase();
      const indexedOptions = q.options
        .map((opt: string, idx: number) => ({ opt: opt.trim().toLowerCase(), idx }))
        .filter((item: any) => item.opt.length > 5)
        .sort((a: any, b: any) => b.opt.length - a.opt.length);

      for (const item of indexedOptions) {
        if (expLower.includes(item.opt)) {
          return item.idx;
        }
      }
    }

    // 3. Fall back to correctAnswerIndex if valid
    if (
      typeof q.correctAnswerIndex === 'number' &&
      q.correctAnswerIndex >= 0 &&
      q.correctAnswerIndex < q.options.length
    ) {
      return q.correctAnswerIndex;
    }

    return 0;
  };

  // Handle MCQ Check
  const handleCheckMcq = () => {
    if (!currentQuestion || selectedMcqOption === null) return;

    const correctIdx = getResolvedCorrectAnswerIndex(currentQuestion);
    const isRight = selectedMcqOption === correctIdx;
    setIsCorrectAnswer(isRight);
    setIsAnswerChecked(true);

    const correctOptionText = currentQuestion.options?.[correctIdx] || '';

    if (isRight) {
      setCorrectAnswersCount((prev) => prev + 1);
      setAnswerFeedback(currentQuestion.explanation || 'Great job!');
    } else {
      setHearts((prev) => Math.max(0, prev - 1));
      setAnswerFeedback(
        `Correct Answer: ${correctOptionText}. ${currentQuestion.explanation || ''}`
      );

      // Record mistake
      const mistake: MistakeRecord = {
        id: 'mistake_' + Math.random().toString(36).substring(2, 9),
        guideId: lesson.guideId,
        lessonId: lesson.id,
        questionPrompt: currentQuestion.prompt,
        questionType: 'mcq',
        options: currentQuestion.options,
        correctAnswer: correctOptionText,
        userAnswer: currentQuestion.options?.[selectedMcqOption] || '',
        explanation: currentQuestion.explanation || '',
        date: new Date().toISOString(),
      };
      setMistakesList((prev) => [...prev, mistake]);
    }
  };

  // Handle Short Answer Check
  const handleCheckShortAnswer = async () => {
    if (!currentQuestion || !shortAnswerInput.trim()) return;

    setIsGrading(true);

    try {
      const res = await fetch('/api/grade-answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questionPrompt: currentQuestion.prompt,
          modelAnswer: currentQuestion.modelAnswer,
          keywords: currentQuestion.keywords,
          userAnswer: shortAnswerInput,
        }),
      });

      if (!res.ok) {
        throw new Error('Grade API error ' + res.status);
      }

      const data = await res.json().catch(() => null);
      if (!data) throw new Error('Invalid JSON response');
      const isRight = Boolean(data.isCorrect);

      setIsCorrectAnswer(isRight);
      const cleanModelAns = cleanDisplayText(currentQuestion.modelAnswer, 'Core concepts and definitions');
      setAnswerFeedback(
        data.feedback
          ? cleanDisplayText(data.feedback)
          : isRight
          ? 'Well said!'
          : `Model Answer: ${cleanModelAns}`
      );
      setIsAnswerChecked(true);

      if (isRight) {
        setCorrectAnswersCount((prev) => prev + 1);
      } else {
        setHearts((prev) => Math.max(0, prev - 1));
        const mistake: MistakeRecord = {
          id: 'mistake_' + Math.random().toString(36).substring(2, 9),
          guideId: lesson.guideId,
          lessonId: lesson.id,
          questionPrompt: currentQuestion.prompt,
          questionType: 'short_answer',
          correctAnswer: currentQuestion.modelAnswer || '',
          userAnswer: shortAnswerInput,
          explanation: data.feedback || '',
          date: new Date().toISOString(),
        };
        setMistakesList((prev) => [...prev, mistake]);
      }
    } catch (err) {
      // Fallback
      const lowerInput = shortAnswerInput.toLowerCase();
      const matched = (currentQuestion.keywords || []).filter((kw) =>
        lowerInput.includes(kw.toLowerCase())
      );
      const isRight = matched.length >= 1;

      const cleanModelAns = cleanDisplayText(currentQuestion.modelAnswer, 'Core concepts and definitions');
      setIsCorrectAnswer(isRight);
      setAnswerFeedback(
        isRight
          ? 'Good job! Ideal answer: ' + cleanModelAns
          : 'Ideal answer: ' + cleanModelAns
      );
      setIsAnswerChecked(true);

      if (isRight) {
        setCorrectAnswersCount((prev) => prev + 1);
      } else {
        setHearts((prev) => Math.max(0, prev - 1));
      }
    } finally {
      setIsGrading(false);
    }
  };

  // Next step transition
  const handleNextStep = () => {
    setIsAnswerChecked(false);
    setSelectedMcqOption(null);
    setShortAnswerInput('');
    setAnswerFeedback('');

    if (currentStepIndex + 1 >= totalSteps) {
      setIsFinished(true);
    } else {
      setCurrentStepIndex((prev) => prev + 1);
    }
  };

  // Calculate final score & finish
  const handleFinishLesson = () => {
    const accuracy = totalQuestions > 0 ? Math.round((correctAnswersCount / totalQuestions) * 100) : 100;
    const bonusXp = accuracy >= 80 ? 5 : 0;
    const finalXp = lesson.xpValue + bonusXp;

    onComplete(accuracy, finalXp, mistakesList);
  };

  return (
    <div className="fixed inset-0 bg-white z-50 flex flex-col justify-between overflow-hidden font-sans">
      {/* Top Header Navigation Bar */}
      <div className="max-w-3xl w-full mx-auto px-4 py-4 flex items-center gap-4 border-b border-slate-100">
        <button
          onClick={onExit}
          className="w-10 h-10 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center font-black cursor-pointer transition-colors"
        >
          <X className="w-6 h-6 stroke-[3]" />
        </button>

        {/* Progress Bar */}
        <div className="flex-1 h-4 bg-slate-200 rounded-full overflow-hidden p-0.5">
          <div
            className="h-full bg-emerald-500 rounded-full transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Hearts Lives Counter */}
        <div className="flex items-center gap-1.5 px-3 py-1 bg-rose-50 border-2 border-rose-200 rounded-2xl font-black text-rose-600">
          <Heart className="w-5 h-5 text-rose-500 fill-rose-500" />
          <span>{hearts}</span>
        </div>
      </div>

      {/* Main Content Body */}
      <div className="flex-1 max-w-2xl w-full mx-auto px-4 py-6 overflow-y-auto flex flex-col justify-center">
        {/* Celebration Results Screen */}
        {isFinished ? (
          <div className="text-center space-y-6 animate-in zoom-in-95 duration-300">
            <div className="w-28 h-28 bg-amber-100 border-b-6 border-amber-300 rounded-full flex items-center justify-center text-6xl mx-auto shadow-xl">
              🎉
            </div>

            <div>
              <h2 className="text-3xl font-black text-slate-800 tracking-tight">
                Lesson Completed!
              </h2>
              <p className="text-slate-500 font-bold mt-1 text-sm">
                You’re one step closer to mastering {lesson.title}!
              </p>
            </div>

            {/* Results Grid */}
            <div className="grid grid-cols-2 gap-4 max-w-md mx-auto">
              <div className="bg-sky-50 border-2 border-sky-300 rounded-2xl p-4 text-center">
                <div className="text-xs font-black uppercase text-sky-500 mb-1">Total XP</div>
                <div className="text-3xl font-black text-sky-600 flex items-center justify-center gap-1">
                  <Sparkles className="w-6 h-6 fill-sky-500" />
                  +{lesson.xpValue} XP
                </div>
              </div>

              <div className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-4 text-center">
                <div className="text-xs font-black uppercase text-emerald-500 mb-1">Accuracy</div>
                <div className="text-3xl font-black text-emerald-600">
                  {totalQuestions > 0 ? Math.round((correctAnswersCount / totalQuestions) * 100) : 100}%
                </div>
              </div>
            </div>

            {/* Streak Bonus Banner */}
            <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 flex items-center justify-center gap-3 max-w-md mx-auto">
              <Flame className="w-8 h-8 text-amber-500 fill-amber-500 animate-bounce" />
              <div className="text-left">
                <div className="text-sm font-black text-amber-800">Streak Updated!</div>
                <div className="text-xs font-semibold text-amber-600">
                  Daily streak maintained. Keep the fire burning!
                </div>
              </div>
            </div>

            <button
              onClick={handleFinishLesson}
              className="w-full max-w-md py-4 bg-emerald-500 hover:bg-emerald-400 text-white font-black text-lg rounded-2xl border-b-4 border-emerald-700 active:border-b-0 active:translate-y-1 transition-all cursor-pointer shadow-lg uppercase tracking-wider mx-auto"
            >
              CONTINUE TO PATH
            </button>
          </div>
        ) : currentCard ? (
          /* Teaching Tip Card Screen */
          <div className="space-y-6 max-w-xl mx-auto w-full animate-in fade-in slide-in-from-bottom-4 duration-300">
            {/* Badge Tag */}
            {currentCard.badge && (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 bg-purple-100 text-purple-700 font-black text-xs uppercase tracking-wider rounded-xl border border-purple-300">
                <Sparkles className="w-4 h-4 fill-purple-500" />
                {currentCard.badge}
              </span>
            )}

            <h2 className="text-2xl sm:text-3xl font-black text-slate-800 tracking-tight">
              {currentCard.title}
            </h2>

            <div className="bg-slate-50 border-2 border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
              <p className="text-slate-700 text-base sm:text-lg font-semibold leading-relaxed">
                {currentCard.content}
              </p>

              {currentCard.keyTakeaway && (
                <div className="bg-emerald-50 border-l-4 border-emerald-500 p-3.5 rounded-r-2xl text-emerald-900 font-bold text-sm">
                  <span className="font-black text-emerald-700 uppercase tracking-wider text-xs block mb-1">
                    💡 Key Takeaway
                  </span>
                  {currentCard.keyTakeaway}
                </div>
              )}

              {currentCard.example && (
                <div className="bg-sky-50 border-l-4 border-sky-500 p-3.5 rounded-r-2xl text-sky-900 font-medium text-xs sm:text-sm">
                  <span className="font-black text-sky-700 uppercase tracking-wider text-[11px] block mb-1">
                    📌 Example
                  </span>
                  {currentCard.example}
                </div>
              )}
            </div>
          </div>
        ) : currentQuestion ? (
          /* Assessment Question Screen */
          <div className="space-y-6 max-w-xl mx-auto w-full animate-in fade-in slide-in-from-bottom-4 duration-300">
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 bg-sky-100 text-sky-700 font-black text-xs uppercase tracking-wider rounded-xl">
                {currentQuestion.type === 'mcq' ? 'Multiple Choice' : 'Short Answer'}
              </span>
            </div>

            <h2 className="text-xl sm:text-2xl font-black text-slate-800">
              {currentQuestion.prompt}
            </h2>

            {/* MCQ Options */}
            {currentQuestion.type === 'mcq' && (
              <div className="space-y-3">
                {currentQuestion.options?.map((option, idx) => {
                  const isSelected = selectedMcqOption === idx;
                  return (
                    <button
                      key={idx}
                      onClick={() => !isAnswerChecked && setSelectedMcqOption(idx)}
                      disabled={isAnswerChecked}
                      className={`w-full p-4 rounded-2xl border-2 border-b-4 font-extrabold text-left transition-all cursor-pointer flex items-center justify-between text-base ${
                        isSelected
                          ? 'bg-sky-50 border-sky-500 text-sky-700 border-b-sky-700 shadow-md'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 border-b-slate-300'
                      }`}
                    >
                      <span>{cleanDisplayText(option, 'Core concept and definition')}</span>
                      <div
                        className={`w-7 h-7 rounded-full border-2 flex items-center justify-center font-black text-xs ${
                          isSelected
                            ? 'bg-sky-500 text-white border-sky-600'
                            : 'border-slate-300 text-slate-400'
                        }`}
                      >
                        {String.fromCharCode(65 + idx)}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Short Answer Input */}
            {currentQuestion.type === 'short_answer' && (
              <div className="space-y-3">
                <textarea
                  value={shortAnswerInput}
                  onChange={(e) => setShortAnswerInput(e.target.value)}
                  disabled={isAnswerChecked}
                  placeholder="Type your explanation here..."
                  rows={4}
                  className="w-full p-4 rounded-2xl border-2 border-slate-300 font-semibold text-slate-800 focus:outline-none focus:border-sky-500 focus:ring-4 focus:ring-sky-100 transition-all placeholder:text-slate-400"
                />
              </div>
            )}
          </div>
        ) : null}
      </div>

      {/* Bottom Action Bar */}
      {!isFinished && (
        <div
          className={`border-t-2 py-4 px-4 transition-colors ${
            isAnswerChecked
              ? isCorrectAnswer
                ? 'bg-emerald-100 border-emerald-300 text-emerald-900'
                : 'bg-rose-100 border-rose-300 text-rose-900'
              : 'bg-white border-slate-200'
          }`}
        >
          <div className="max-w-2xl w-full mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
            {/* Feedback Pop-up Details */}
            {isAnswerChecked ? (
              <div className="flex items-start gap-3 flex-1">
                {isCorrectAnswer ? (
                  <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0" />
                ) : (
                  <XCircle className="w-8 h-8 text-rose-600 shrink-0" />
                )}
                <div>
                  <div className="font-black text-lg">
                    {isCorrectAnswer ? 'Excellent!' : 'Incorrect'}
                  </div>
                  <div className="text-sm font-medium text-slate-700">
                    {answerFeedback}
                  </div>
                </div>
              </div>
            ) : (
              <div className="hidden sm:block text-xs font-bold text-slate-400 uppercase tracking-wider">
                {currentCard ? 'Read the tip then continue' : 'Select an answer to check'}
              </div>
            )}

            {/* Action Buttons */}
            {currentCard ? (
              <button
                onClick={handleNextStep}
                className="w-full sm:w-auto px-8 py-3.5 bg-emerald-500 hover:bg-emerald-400 text-white font-black rounded-2xl border-b-4 border-emerald-700 active:border-b-0 active:translate-y-1 transition-all cursor-pointer shadow-md uppercase tracking-wider text-base"
              >
                GOT IT!
              </button>
            ) : isAnswerChecked ? (
              <button
                onClick={handleNextStep}
                className={`w-full sm:w-auto px-8 py-3.5 text-white font-black rounded-2xl border-b-4 active:border-b-0 active:translate-y-1 transition-all cursor-pointer shadow-md uppercase tracking-wider text-base ${
                  isCorrectAnswer
                    ? 'bg-emerald-500 hover:bg-emerald-400 border-emerald-700'
                    : 'bg-rose-500 hover:bg-rose-400 border-rose-700'
                }`}
              >
                CONTINUE
              </button>
            ) : (
              <button
                onClick={
                  currentQuestion?.type === 'mcq'
                    ? handleCheckMcq
                    : handleCheckShortAnswer
                }
                disabled={
                  (currentQuestion?.type === 'mcq' && selectedMcqOption === null) ||
                  (currentQuestion?.type === 'short_answer' && !shortAnswerInput.trim()) ||
                  isGrading
                }
                className="w-full sm:w-auto px-8 py-3.5 bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-200 disabled:border-slate-300 disabled:text-slate-400 text-white font-black rounded-2xl border-b-4 border-emerald-700 active:border-b-0 active:translate-y-1 transition-all cursor-pointer shadow-md uppercase tracking-wider text-base flex items-center justify-center gap-2"
              >
                {isGrading ? (
                  <span>CHECKING...</span>
                ) : (
                  <span>CHECK</span>
                )}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
