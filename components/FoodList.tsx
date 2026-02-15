import React, { useState } from 'react';
import { FoodEntry, DisplayMode } from '../types';
import { Trash2, Edit2, AlertCircle, CheckCircle, HelpCircle, AlertTriangle } from 'lucide-react';

interface FoodListProps {
  entries: FoodEntry[];
  mode: DisplayMode;
  onDelete: (id: string) => void;
  onEdit: (entry: FoodEntry) => void;
}

const FoodList: React.FC<FoodListProps> = ({ entries, mode, onDelete, onEdit }) => {
  if (entries.length === 0) {
    return (
      <div className="py-12 text-center text-stone-400">
        <p>No food logged today.</p>
        <p className="text-sm mt-1">Tap + to add your first meal.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3 pb-24">
      {entries.slice().reverse().map((entry) => (
        <FoodItem key={entry.id} entry={entry} mode={mode} onDelete={onDelete} onEdit={onEdit} />
      ))}
    </div>
  );
};

const FoodItem: React.FC<{ 
  entry: FoodEntry; 
  mode: DisplayMode;
  onDelete: (id: string) => void; 
  onEdit: (entry: FoodEntry) => void; 
}> = ({ entry, mode, onDelete, onEdit }) => {
  const [isExpanded, setIsExpanded] = useState(false);

  // Risk Badge Indicator
  const getRiskIndicator = () => {
    switch(entry.riskLevel) {
      case 'critical':
      case 'high':
        return <div className="bg-rose-100 text-rose-600 px-1.5 py-0.5 rounded-md text-[9px] font-bold flex items-center gap-1"><AlertTriangle size={8} /> HIGH COPPER</div>;
      case 'moderate':
        return <div className="bg-amber-100 text-amber-600 px-1.5 py-0.5 rounded-md text-[9px] font-bold">MODERATE</div>;
      default:
        return null;
    }
  };

  const formatTime = (ts: number) => {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const displayValue = mode === 'copper' 
    ? `${entry.copperAmount.toFixed(2)} mg`
    : `${Math.round(entry.calories)} kcal`;

  const primaryColor = mode === 'copper' ? 'text-copper-600' : 'text-stone-700';

  // Determine container style based on risk level
  let containerStyle = 'border-stone-100'; // Default safe style
  
  if (entry.riskLevel === 'critical' || entry.riskLevel === 'high') {
    containerStyle = 'border-rose-200 ring-1 ring-rose-100 shadow-sm shadow-rose-100/50';
  } else if (entry.riskLevel === 'moderate') {
    containerStyle = 'border-amber-200 ring-1 ring-amber-50';
  }

  return (
    <div className={`bg-white rounded-xl shadow-sm border transition-all ${containerStyle}`}>
      <div 
        className="p-4 flex items-center justify-between cursor-pointer active:bg-stone-50"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2 mb-0.5">
            <h3 className="font-semibold text-stone-800">{entry.foodName}</h3>
            {getRiskIndicator()}
            {entry.isManualOverride && (
              <span className="text-[10px] px-1.5 py-0.5 bg-stone-100 text-stone-500 rounded-md font-medium">Edited</span>
            )}
          </div>
          <p className="text-xs text-stone-500">{formatTime(entry.timestamp)} &middot; {entry.originalInput}</p>
        </div>
        
        <div className="flex flex-col items-end">
          <span className={`font-bold ${primaryColor}`}>{displayValue}</span>
          <div className="flex items-center gap-1 mt-1 text-xs text-stone-400">
            {entry.confidence === 'high' ? <CheckCircle size={12} /> : entry.confidence === 'low' ? <AlertCircle size={12} /> : <HelpCircle size={12} />}
            <span className="capitalize">{entry.confidence}</span>
          </div>
        </div>
      </div>

      {isExpanded && (
        <div className="bg-stone-50 px-4 py-3 border-t border-stone-100 animate-in slide-in-from-top-2 duration-200 rounded-b-xl">
          <div className="flex justify-between items-start mb-3 text-xs text-stone-500 bg-white p-2 rounded-lg border border-stone-100">
             <div>
                <span className="block font-bold text-copper-700">Copper</span>
                {entry.copperAmount.toFixed(2)} mg
             </div>
             <div>
                <span className="block font-bold text-stone-700">Calories</span>
                {Math.round(entry.calories)} kcal
             </div>
          </div>

          <p className="text-sm text-stone-600 mb-4 italic">
            "{entry.reasoning}"
          </p>
          <div className="flex justify-end gap-3">
            <button 
              onClick={(e) => { e.stopPropagation(); onDelete(entry.id); }}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-lg transition-colors"
            >
              <Trash2 size={14} />
              Delete
            </button>
            <button 
              onClick={(e) => { e.stopPropagation(); onEdit(entry); }}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-stone-700 bg-stone-200 hover:bg-stone-300 rounded-lg transition-colors"
            >
              <Edit2 size={14} />
              Edit Values
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default FoodList;