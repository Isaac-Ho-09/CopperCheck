import React from 'react';

interface ProgressBarProps {
  current: number;
  limit: number;
  unit: string;
  label: string;
}

const ProgressBar: React.FC<ProgressBarProps> = ({ current, limit, unit, label }) => {
  const percentage = Math.min((current / limit) * 100, 100);
  
  // Determine color based on threshold
  let colorClass = 'bg-emerald-500'; // Safe/Green
  if (current >= limit) {
    colorClass = 'bg-rose-500'; // Over/Red
  } else if (current >= limit * 0.8) {
    colorClass = 'bg-amber-400'; // Warning/Yellow
  }

  // Use distinct color for Calories if we are tracking calories (limit usually > 1000)
  // Or purely based on props. But keeping the R/Y/G logic is fine for limits.
  // We can customize the bar base color if needed.

  return (
    <div className="w-full">
      <div className="flex justify-between items-end mb-2">
        <div>
          <span className="text-3xl font-bold text-stone-800">{current.toFixed(unit === 'mg' ? 2 : 0)}</span>
          <span className="text-sm text-stone-500 ml-1">{unit}</span>
        </div>
        <div className="text-right">
          <span className="text-xs text-stone-400 uppercase tracking-wide font-medium">Limit</span>
          <div className="text-sm font-semibold text-stone-600">{limit.toFixed(unit === 'mg' ? 1 : 0)} {unit}</div>
        </div>
      </div>
      
      <div className="h-4 w-full bg-stone-200 rounded-full overflow-hidden shadow-inner relative">
        <div 
          className={`h-full ${colorClass} transition-all duration-700 ease-out rounded-full`}
          style={{ width: `${percentage}%` }}
        />
        {/* Simple limit marker line if under 100% */}
        {percentage < 100 && (
          <div className="absolute top-0 bottom-0 right-0 w-px bg-stone-400 opacity-50" />
        )}
      </div>

      <div className="flex justify-between mt-2 text-xs text-stone-400 font-medium">
        <span>0 {unit}</span>
        <span>{percentage >= 100 ? 'Limit Exceeded' : label}</span>
      </div>
    </div>
  );
};

export default ProgressBar;