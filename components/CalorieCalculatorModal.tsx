import React, { useState, useEffect } from 'react';
import { X, Calculator, ChevronRight, Activity, Ruler, Weight as WeightIcon, Calendar, Sparkles, Loader2 } from 'lucide-react';
import { analyzeActivityLevel } from '../services/geminiService';

interface CalorieCalculatorModalProps {
  onClose: () => void;
  onSave: (calories: number) => void;
  currentLimit: number;
}

type Gender = 'male' | 'female';
type UnitSystem = 'metric' | 'imperial';
type Goal = 'cut' | 'maintain' | 'bulk';
type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'athlete' | 'custom';

const CalorieCalculatorModal: React.FC<CalorieCalculatorModalProps> = ({ onClose, onSave, currentLimit }) => {
  // State
  const [gender, setGender] = useState<Gender>('male');
  const [unit, setUnit] = useState<UnitSystem>('imperial');
  const [age, setAge] = useState<string>('30');
  
  // Metric Inputs
  const [weightKg, setWeightKg] = useState<string>('70');
  const [heightCm, setHeightCm] = useState<string>('170');

  // Imperial Inputs
  const [weightLbs, setWeightLbs] = useState<string>('150');
  const [heightFt, setHeightFt] = useState<string>('5');
  const [heightIn, setHeightIn] = useState<string>('9');

  const [activity, setActivity] = useState<ActivityLevel>('sedentary');
  const [customDescription, setCustomDescription] = useState('');
  const [customMultiplier, setCustomMultiplier] = useState<number>(1.2);
  const [isAnalyzingActivity, setIsAnalyzingActivity] = useState(false);

  const [goal, setGoal] = useState<Goal>('maintain');
  const [result, setResult] = useState<number | null>(null);

  // Auto-calculate when inputs change
  useEffect(() => {
    calculate();
  }, [gender, unit, age, weightKg, heightCm, weightLbs, heightFt, heightIn, activity, customMultiplier, goal]);

  const handleAnalyzeActivity = async () => {
    if (!customDescription.trim()) return;
    
    setIsAnalyzingActivity(true);
    const multiplier = await analyzeActivityLevel(customDescription);
    setCustomMultiplier(multiplier);
    setIsAnalyzingActivity(false);
  };

  const calculate = () => {
    const ageNum = parseFloat(age);
    if (isNaN(ageNum) || ageNum <= 0) return;

    let w = 0; // weight in kg
    let h = 0; // height in cm

    if (unit === 'metric') {
      w = parseFloat(weightKg);
      h = parseFloat(heightCm);
    } else {
      w = parseFloat(weightLbs) * 0.453592;
      const ft = parseFloat(heightFt) || 0;
      const inch = parseFloat(heightIn) || 0;
      h = ((ft * 12) + inch) * 2.54;
    }

    if (isNaN(w) || isNaN(h) || w <= 0 || h <= 0) {
      setResult(null);
      return;
    }

    // Mifflin-St Jeor Equation
    let bmr = (10 * w) + (6.25 * h) - (5 * ageNum);
    if (gender === 'male') {
      bmr += 5;
    } else {
      bmr -= 161;
    }

    // Activity Multipliers
    let multiplier = 1.2;
    if (activity === 'custom') {
      multiplier = customMultiplier;
    } else {
      const multipliers: Record<Exclude<ActivityLevel, 'custom'>, number> = {
        sedentary: 1.2,
        light: 1.375,
        moderate: 1.55,
        active: 1.725,
        athlete: 1.9
      };
      multiplier = multipliers[activity];
    }

    let tdee = bmr * multiplier;

    // Goal Adjustment
    if (goal === 'cut') tdee -= 500;
    if (goal === 'bulk') tdee += 500;

    // Safety floor
    setResult(Math.max(1200, Math.round(tdee)));
  };

  const handleSave = () => {
    if (result) {
      onSave(result);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center animate-in fade-in duration-200 p-0 sm:p-4">
      <div className="bg-white w-full h-[90vh] sm:h-auto sm:max-w-md rounded-t-3xl sm:rounded-2xl shadow-xl overflow-hidden flex flex-col animate-in slide-in-from-bottom-10">
        
        {/* Header */}
        <div className="p-4 border-b border-stone-100 flex justify-between items-center bg-stone-50">
          <h2 className="text-xl font-bold text-stone-800 flex items-center gap-2">
            <Calculator className="text-stone-600" size={20} />
            Calorie Calculator
          </h2>
          <button onClick={onClose} className="p-2 hover:bg-stone-200 rounded-full text-stone-400 transition-colors">
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 scrollbar-hide">
          
          {/* Unit Toggle */}
          <div className="flex justify-center mb-6">
            <div className="bg-stone-100 p-1 rounded-lg flex">
              <button 
                onClick={() => setUnit('imperial')}
                className={`px-4 py-1.5 rounded-md text-xs font-bold transition-all ${unit === 'imperial' ? 'bg-white shadow-sm text-stone-800' : 'text-stone-400'}`}
              >
                Imperial (lbs/ft)
              </button>
              <button 
                onClick={() => setUnit('metric')}
                className={`px-4 py-1.5 rounded-md text-xs font-bold transition-all ${unit === 'metric' ? 'bg-white shadow-sm text-stone-800' : 'text-stone-400'}`}
              >
                Metric (kg/cm)
              </button>
            </div>
          </div>

          <div className="space-y-5">
            
            {/* Gender */}
            <div>
              <label className="text-xs font-semibold text-stone-400 uppercase tracking-wide mb-2 block">Gender</label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => setGender('male')}
                  className={`py-3 rounded-xl border-2 font-medium text-sm transition-all ${gender === 'male' ? 'border-stone-800 bg-stone-800 text-white' : 'border-stone-100 bg-white text-stone-600'}`}
                >
                  Male
                </button>
                <button
                  onClick={() => setGender('female')}
                  className={`py-3 rounded-xl border-2 font-medium text-sm transition-all ${gender === 'female' ? 'border-stone-800 bg-stone-800 text-white' : 'border-stone-100 bg-white text-stone-600'}`}
                >
                  Female
                </button>
              </div>
            </div>

            {/* Age */}
            <div>
              <label className="text-xs font-semibold text-stone-400 uppercase tracking-wide mb-2 block flex items-center gap-1">
                <Calendar size={12} /> Age
              </label>
              <input 
                type="number" 
                value={age} 
                onChange={e => setAge(e.target.value)}
                className="w-full bg-stone-50 border border-stone-200 rounded-xl px-4 py-3 text-lg font-semibold text-stone-800 focus:ring-2 focus:ring-stone-400 outline-none"
              />
            </div>

            {/* Weight & Height */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-stone-400 uppercase tracking-wide mb-2 block flex items-center gap-1">
                  <WeightIcon size={12} /> Weight
                </label>
                {unit === 'metric' ? (
                  <div className="relative">
                    <input 
                      type="number" 
                      value={weightKg} 
                      onChange={e => setWeightKg(e.target.value)}
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl px-4 py-3 text-lg font-semibold text-stone-800 focus:ring-2 focus:ring-stone-400 outline-none"
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-stone-400 text-sm">kg</span>
                  </div>
                ) : (
                  <div className="relative">
                    <input 
                      type="number" 
                      value={weightLbs} 
                      onChange={e => setWeightLbs(e.target.value)}
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl px-4 py-3 text-lg font-semibold text-stone-800 focus:ring-2 focus:ring-stone-400 outline-none"
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-stone-400 text-sm">lbs</span>
                  </div>
                )}
              </div>

              <div>
                <label className="text-xs font-semibold text-stone-400 uppercase tracking-wide mb-2 block flex items-center gap-1">
                   <Ruler size={12} /> Height
                </label>
                {unit === 'metric' ? (
                  <div className="relative">
                    <input 
                      type="number" 
                      value={heightCm} 
                      onChange={e => setHeightCm(e.target.value)}
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl px-4 py-3 text-lg font-semibold text-stone-800 focus:ring-2 focus:ring-stone-400 outline-none"
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-stone-400 text-sm">cm</span>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <input 
                        type="number" 
                        value={heightFt} 
                        onChange={e => setHeightFt(e.target.value)}
                        className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3 py-3 text-lg font-semibold text-stone-800 focus:ring-2 focus:ring-stone-400 outline-none"
                      />
                      <span className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 text-xs">ft</span>
                    </div>
                    <div className="relative flex-1">
                      <input 
                        type="number" 
                        value={heightIn} 
                        onChange={e => setHeightIn(e.target.value)}
                        className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3 py-3 text-lg font-semibold text-stone-800 focus:ring-2 focus:ring-stone-400 outline-none"
                      />
                      <span className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 text-xs">in</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Activity Level */}
            <div>
              <label className="text-xs font-semibold text-stone-400 uppercase tracking-wide mb-2 block flex items-center gap-1">
                <Activity size={12} /> Activity
              </label>
              <select 
                value={activity}
                onChange={(e) => setActivity(e.target.value as ActivityLevel)}
                className="w-full bg-stone-50 border border-stone-200 rounded-xl px-4 py-3 text-stone-800 font-medium focus:ring-2 focus:ring-stone-400 outline-none appearance-none mb-2"
              >
                <option value="sedentary">Sedentary (Office job, little exercise)</option>
                <option value="light">Light (Exercise 1-3 times/week)</option>
                <option value="moderate">Moderate (Exercise 3-5 times/week)</option>
                <option value="active">Active (Daily exercise/physical job)</option>
                <option value="athlete">Athlete (Intense exercise 2x/day)</option>
                <option value="custom">Custom (Describe your habits)</option>
              </select>

              {activity === 'custom' && (
                <div className="bg-stone-50 border border-stone-200 rounded-xl p-3 animate-in fade-in slide-in-from-top-2">
                   <div className="flex justify-between items-center mb-2">
                      <label className="text-xs font-semibold text-copper-600">Your Routine</label>
                      <span className="text-[10px] bg-stone-200 text-stone-600 px-2 py-0.5 rounded-full">
                        Score: {customMultiplier.toFixed(2)}x
                      </span>
                   </div>
                   <textarea 
                     value={customDescription}
                     onChange={(e) => setCustomDescription(e.target.value)}
                     placeholder="e.g. I work a desk job but play tennis twice a week and walk my dog 30 mins daily."
                     className="w-full text-sm bg-white border border-stone-200 rounded-lg p-3 text-stone-700 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-copper-200 resize-none h-20 mb-2"
                   />
                   <button
                     onClick={handleAnalyzeActivity}
                     disabled={isAnalyzingActivity || !customDescription.trim()}
                     className="w-full py-2 bg-copper-100 text-copper-800 text-sm font-bold rounded-lg hover:bg-copper-200 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                   >
                     {isAnalyzingActivity ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                     {isAnalyzingActivity ? 'Analyzing...' : 'Calculate Score with AI'}
                   </button>
                </div>
              )}
            </div>

             {/* Goal */}
             <div>
              <label className="text-xs font-semibold text-stone-400 uppercase tracking-wide mb-2 block">Goal</label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => setGoal('cut')}
                  className={`py-2 px-1 rounded-lg border font-medium text-xs transition-all ${goal === 'cut' ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-stone-100 bg-white text-stone-500'}`}
                >
                  Lose Weight
                </button>
                <button
                  onClick={() => setGoal('maintain')}
                  className={`py-2 px-1 rounded-lg border font-medium text-xs transition-all ${goal === 'maintain' ? 'border-stone-300 bg-stone-100 text-stone-800' : 'border-stone-100 bg-white text-stone-500'}`}
                >
                  Maintain
                </button>
                <button
                  onClick={() => setGoal('bulk')}
                  className={`py-2 px-1 rounded-lg border font-medium text-xs transition-all ${goal === 'bulk' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-stone-100 bg-white text-stone-500'}`}
                >
                  Gain Muscle
                </button>
              </div>
            </div>

          </div>
        </div>

        {/* Footer / Result */}
        <div className="bg-stone-50 p-4 border-t border-stone-100 pb-safe-bottom">
           <div className="flex justify-between items-center mb-4 px-2">
             <span className="text-sm font-semibold text-stone-500">Estimated Need:</span>
             <span className="text-3xl font-bold text-stone-800">{result ? result.toLocaleString() : '--'} <span className="text-sm text-stone-400 font-normal">kcal/day</span></span>
           </div>
           
           <button 
             onClick={handleSave}
             disabled={!result}
             className="w-full py-4 bg-stone-800 text-white rounded-xl font-bold shadow-lg hover:bg-stone-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
           >
             Use This Estimate
             <ChevronRight size={18} />
           </button>
        </div>
      </div>
    </div>
  );
};

export default CalorieCalculatorModal;