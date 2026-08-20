"use client";

import { useState } from "react";
import type { QuizQuestion } from "./learnData";

interface ArticleQuizProps {
  articleTitle: string;
  questions: QuizQuestion[];
}

export function ArticleQuiz({ articleTitle, questions }: ArticleQuizProps) {
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);

  if (!questions || questions.length === 0) return null;

  function handleSelect(questionId: string, optionIndex: number) {
    if (submitted) return;
    setSelectedAnswers((prev) => ({
      ...prev,
      [questionId]: optionIndex,
    }));
  }

  function handleSubmit() {
    setSubmitted(true);
  }

  function handleReset() {
    setSelectedAnswers({});
    setSubmitted(false);
  }

  const answeredCount = Object.keys(selectedAnswers).length;
  const isComplete = answeredCount === questions.length;

  const correctCount = submitted
    ? questions.filter((q) => selectedAnswers[q.id] === q.correctIndex).length
    : 0;

  return (
    <section className="my-10 rounded-xl border border-border bg-surface p-6 sm:p-8 flex flex-col gap-6 shadow-sm" aria-labelledby="quiz-heading">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/50 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded bg-accent/10 px-2.5 py-0.5 text-label uppercase text-accent font-semibold">
              Knowledge Check
            </span>
            <span className="text-label text-text-secondary">Self-Assessment</span>
          </div>
          <h3 id="quiz-heading" className="font-display text-section-heading text-text-primary mt-1">
            Test Your Understanding: {articleTitle}
          </h3>
        </div>

        {submitted && (
          <div className="flex items-center gap-2">
            <span
              className={`rounded-full px-3.5 py-1 text-label font-bold border ${
                correctCount === questions.length
                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                  : correctCount >= 1
                  ? "bg-amber-500/10 text-amber-400 border-amber-500/30"
                  : "bg-rose-500/10 text-rose-400 border-rose-500/30"
              }`}
            >
              Score: {correctCount} / {questions.length} Correct
            </span>
          </div>
        )}
      </div>

      {/* Questions Deck */}
      <div className="flex flex-col gap-6">
        {questions.map((q, qIndex) => {
          const selected = selectedAnswers[q.id];
          const isCorrect = selected === q.correctIndex;

          return (
            <div
              key={q.id}
              className="flex flex-col gap-3 rounded-lg border border-border/70 bg-elevated/30 p-5"
            >
              <div className="flex items-start gap-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent/10 text-xs font-bold text-accent">
                  {qIndex + 1}
                </span>
                <h4 className="text-body font-medium text-text-primary text-base">
                  {q.question}
                </h4>
              </div>

              {/* Options */}
              <div className="grid grid-cols-1 gap-2.5 pt-2">
                {q.options.map((opt, optIndex) => {
                  const isOptionSelected = selected === optIndex;
                  let optionStyle = "border-border/60 bg-surface hover:border-border hover:bg-elevated/70 text-text-primary";

                  if (submitted) {
                    if (optIndex === q.correctIndex) {
                      optionStyle = "border-emerald-500/60 bg-emerald-500/10 text-emerald-300 font-medium";
                    } else if (isOptionSelected && !isCorrect) {
                      optionStyle = "border-rose-500/60 bg-rose-500/10 text-rose-300";
                    } else {
                      optionStyle = "border-border/40 bg-surface/50 text-text-secondary opacity-60";
                    }
                  } else if (isOptionSelected) {
                    optionStyle = "border-accent bg-accent/10 text-accent font-medium";
                  }

                  return (
                    <button
                      key={optIndex}
                      type="button"
                      disabled={submitted}
                      onClick={() => handleSelect(q.id, optIndex)}
                      className={`flex items-center gap-3 rounded-lg border p-3 text-left text-sm transition-all press-scale ${optionStyle}`}
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-current text-xs">
                        {String.fromCharCode(65 + optIndex)}
                      </span>
                      <span className="flex-1">{opt}</span>
                    </button>
                  );
                })}
              </div>

              {/* Explanation on submit */}
              {submitted && (
                <div
                  className={`mt-2 rounded-lg p-3.5 text-xs leading-relaxed border ${
                    isCorrect
                      ? "bg-emerald-500/5 border-emerald-500/20 text-text-primary"
                      : "bg-amber-500/5 border-amber-500/20 text-text-primary"
                  }`}
                >
                  <span className="font-semibold block mb-1">
                    {isCorrect ? "✓ Correct!" : "⚠️ Explanation:"}
                  </span>
                  <p className="text-text-secondary">{q.explanation}</p>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Action Footer */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-border/50 pt-4">
        <span className="text-caption text-text-secondary">
          {submitted
            ? `Completed · ${correctCount} of ${questions.length} correct`
            : `${answeredCount} of ${questions.length} questions answered`}
        </span>

        <div className="flex items-center gap-3">
          {submitted ? (
            <button
              type="button"
              onClick={handleReset}
              className="rounded-md border border-border bg-surface px-4 py-2 text-label font-medium text-text-primary hover:bg-elevated transition-colors press-scale"
            >
              Retake Quiz
            </button>
          ) : (
            <button
              type="button"
              disabled={!isComplete}
              onClick={handleSubmit}
              className={`rounded-md px-5 py-2 text-label font-medium transition-colors press-scale ${
                isComplete
                  ? "bg-accent text-accent-contrast hover:bg-accent-muted cursor-pointer"
                  : "bg-elevated text-text-secondary opacity-50 cursor-not-allowed"
              }`}
            >
              Submit Answers
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
