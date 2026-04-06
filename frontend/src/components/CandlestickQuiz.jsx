import React, { useState } from 'react';
import candlestick from '@/data/candlestick.json';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft, CheckCircle2, XCircle } from 'lucide-react';

export default function CandlestickQuiz() {
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [showExplanation, setShowExplanation] = useState(false);
  const [score, setScore] = useState(0);
  const [isFinished, setIsFinished] = useState(false);

  const categories = Object.keys(candlestick);

  const handleCategorySelect = (category) => {
    const categoryData = candlestick[category];
    // Shuffle
    const shuffled = [...categoryData.quizBank].sort(() => Math.random() - 0.5);
    setQuestions(shuffled);
    setSelectedCategory(category);
    setCurrentIndex(0);
    setScore(0);
    setIsFinished(false);
    setSelectedAnswer(null);
    setShowExplanation(false);
  };

  const handleAnswerClick = (option) => {
    if (showExplanation) return;
    setSelectedAnswer(option);
    setShowExplanation(true);
    if (option === questions[currentIndex].correctAnswer) {
      setScore(s => s + 1);
    }
  };

  const handleNext = () => {
    if (currentIndex + 1 < questions.length) {
      setCurrentIndex(currentIndex + 1);
      setSelectedAnswer(null);
      setShowExplanation(false);
    } else {
      setIsFinished(true);
    }
  };

  const resetQuiz = () => {
    setSelectedCategory(null);
    setQuestions([]);
  };

  if (!selectedCategory) {
    return (
      <div className="w-full max-w-5xl mx-auto p-4 animate-in fade-in zoom-in duration-500">
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-[var(--gold)] mb-2" style={{ fontFamily: 'var(--font-heading)' }}>Knowledge Base</h2>
          <p className="text-muted-foreground">Select a technical analysis category to test your knowledge.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {categories.map((cat) => (
            <Card key={cat} className="group cursor-pointer hover:border-[var(--gold)] transition-all bg-[#111] border-zinc-800" onClick={() => handleCategorySelect(cat)}>
              <CardHeader>
                <CardTitle className="text-xl text-zinc-100 group-hover:text-[var(--gold)] transition-colors">{cat}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-zinc-400 line-clamp-3 mb-4">{candlestick[cat].description}</p>
                <p className="text-xs text-zinc-500 font-semibold uppercase tracking-wider">{candlestick[cat].quizBank.length} Questions</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (isFinished) {
    return (
      <div className="w-full max-w-lg mx-auto p-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <Card className="bg-[#111] border-zinc-800 text-center py-12">
          <CardHeader>
            <CardTitle className="text-3xl font-bold text-[var(--gold)] tracking-wide" style={{ fontFamily: 'var(--font-heading)' }}>
              Completed!
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="py-4">
              <span className="text-6xl font-black text-white">{score}</span>
              <span className="text-2xl text-zinc-500"> / {questions.length}</span>
            </div>
            <p className="text-zinc-400 font-medium">
              {score === questions.length ? "Perfect score! Outstanding knowledge." : 
               score >= questions.length * 0.7 ? "Great job! You have a solid grasp." : 
               "Good effort! Keep reviewing these concepts."}
            </p>
          </CardContent>
          <CardFooter className="flex justify-center mt-6">
            <Button onClick={resetQuiz} className="bg-[var(--gold)] text-black font-semibold hover:bg-yellow-600 w-full sm:w-auto">
              Go back to Categories
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  const currentQ = questions[currentIndex];
  // Note: progress calculation (how many completely answered vs total)
  const progressPercent = (currentIndex / questions.length) * 100;

  return (
    <div className="w-full max-w-3xl mx-auto p-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <Button variant="ghost" className="mb-6 text-zinc-400 hover:text-white" onClick={resetQuiz}>
        <ArrowLeft className="w-4 h-4 mr-2" /> Back to Categories
      </Button>

      <Card className="bg-[#111] border-zinc-800 shadow-2xl relative overflow-hidden">
        {/* Progress Bar Header */}
        <div className="absolute top-0 left-0 w-full h-1.5 bg-zinc-800/50">
          <div className="h-full bg-[var(--gold)] transition-all duration-500 ease-in-out" style={{ width: `${progressPercent}%` }} />
        </div>

        <CardHeader className="pt-8 px-6 sm:px-8">
          <div className="flex justify-between items-center mb-6">
            <span className="text-sm font-bold text-[var(--gold)] uppercase tracking-widest">{selectedCategory}</span>
            <span className="text-sm font-medium text-zinc-500 bg-zinc-900 px-3 py-1 rounded-full border border-zinc-800">
              Q {currentIndex + 1} of {questions.length}
            </span>
          </div>
          <CardTitle className="text-xl md:text-2xl lg:text-3xl text-zinc-100 leading-snug font-medium">
            {currentQ.question}
          </CardTitle>
        </CardHeader>

        <CardContent className="space-y-6 px-6 sm:px-8">
          {candlestick[selectedCategory].imagePath && (
            <div className="flex justify-center py-6 bg-zinc-900/30 rounded-xl border border-zinc-800/50 my-6">
              <img 
                src={candlestick[selectedCategory].imagePath} 
                alt={`${selectedCategory} visualization`} 
                className="max-h-56 object-contain drop-shadow-lg"
                onError={(e) => { e.target.style.display = 'none' }} // Hide if image missing
              />
            </div>
          )}

          <div className="grid gap-3">
            {currentQ.options.map((opt, idx) => {
              let btnClass = "justify-start h-auto py-4 px-5 text-left whitespace-normal border-zinc-700 bg-zinc-900/50 hover:bg-zinc-800 hover:border-zinc-600 hover:text-zinc-100 transition-all font-normal text-base";
              let icon = null;

              if (showExplanation) {
                if (opt === currentQ.correctAnswer) {
                  btnClass = "justify-start h-auto py-4 px-5 text-left whitespace-normal bg-emerald-950/30 border-emerald-900/50 text-emerald-400 hover:bg-emerald-950/30 opacity-100 font-medium";
                  icon = <CheckCircle2 className="w-5 h-5 ml-auto text-emerald-500 shrink-0" />;
                } else if (opt === selectedAnswer) {
                  btnClass = "justify-start h-auto py-4 px-5 text-left whitespace-normal bg-rose-950/30 border-rose-900/50 text-rose-400 hover:bg-rose-950/30 opacity-100 font-medium";
                  icon = <XCircle className="w-5 h-5 ml-auto text-rose-500 shrink-0" />;
                } else {
                  btnClass = "justify-start h-auto py-4 px-5 text-left whitespace-normal opacity-30 cursor-not-allowed border-zinc-800 bg-transparent font-normal hover:bg-transparent hover:text-current";
                }
              }

              return (
                <Button 
                  key={idx} 
                  variant="outline" 
                  className={btnClass}
                  onClick={() => handleAnswerClick(opt)}
                  disabled={showExplanation}
                >
                  <span className="flex-1 pr-4 leading-relaxed">{opt}</span>
                  {icon}
                </Button>
              );
            })}
          </div>

          {showExplanation && (
            <div className="mt-8 p-5 rounded-xl bg-zinc-900/80 border border-zinc-800 animate-in fade-in slide-in-from-top-4">
              <div className="flex gap-4">
                <div className="mt-0.5">
                  {selectedAnswer === currentQ.correctAnswer ? (
                    <div className="w-8 h-8 rounded-full bg-emerald-950/50 flex items-center justify-center border border-emerald-900">
                      <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                    </div>
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-rose-950/50 flex items-center justify-center border border-rose-900">
                      <XCircle className="w-5 h-5 text-rose-500" />
                    </div>
                  )}
                </div>
                <div className="flex-1">
                  <h4 className={`font-semibold mb-1 tracking-wide ${selectedAnswer === currentQ.correctAnswer ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {selectedAnswer === currentQ.correctAnswer ? "CORRECT" : "INCORRECT"}
                  </h4>
                  <p className="text-zinc-300 leading-relaxed">
                    {currentQ.explanation}
                  </p>
                </div>
              </div>
            </div>
          )}
        </CardContent>

        <div className={`transition-all duration-300 ease-in-out ${showExplanation ? 'opacity-100 max-h-32' : 'opacity-0 max-h-0'} overflow-hidden`}>
          <CardFooter className="bg-zinc-900/80 border-t border-zinc-800/80 px-6 sm:px-8 py-5 flex justify-end">
            <Button onClick={handleNext} className="bg-[var(--gold)] text-black hover:bg-yellow-600 font-bold px-8 shadow-lg shadow-[var(--gold)]/20">
              {currentIndex + 1 < questions.length ? "Next Question" : "View Results"}
            </Button>
          </CardFooter>
        </div>
      </Card>
    </div>
  );
}
