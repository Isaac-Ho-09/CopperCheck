import React, { useState, useEffect } from 'react';
import { FoodEntry } from '../types';
import { X, Check } from 'lucide-react';

interface EditModalProps {
  entry: FoodEntry | null;
  onClose: () => void;
  onSave: (id: string, newCopper: number, newCalories: number) => void;
}

const EditModal: React.FC<EditModalProps> = ({ entry, onClose, onSave }) => {
  const [copper, setCopper] = useState<string>('');
  const [calories, setCalories] = useState<string>('');

  useEffect(() => {
    if (entry) {
      setCopper(entry.copperAmount.toString());
      setCalories(entry.calories ? entry.calories.toString() : '0');
    }
  }, [entry]);

  if (!entry) return null;

  const handleSave = () => {
    const parsedCopper = parseFloat(copper);
    const parsedCalories = parseFloat(calories);
    
    if (!isNaN(parsedCopper) && !isNaN(parsedCalories) && parsedCopper >= 0 && parsedCalories >= 0) {
      onSave(entry.id, parsedCopper, parsedCalories);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-sm rounded-2xl shadow-xl overflow-hidden p-6 animate-in zoom-in-95 duration-200">
        <div className="flex justify-between items-start mb-4">
          <h2 className="text-lg font-bold text-stone-800">Adjust Nutrition</h2>
          <button onClick={onClose} className="text-stone-400 hover:text-stone-600">
            <X size={20} />
          </button>
        </div>

        <p className="text-sm text-stone-600 mb-6">
          Manually update values for <span className="font-semibold text-copper-700">{entry.foodName}</span>.
        </p>

        <div className="space-y-4 mb-6">
          <div>
            <label className="block text-xs font-medium text-copper-600 uppercase tracking-wide mb-2">
              Copper (mg)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={copper}
              onChange={(e) => setCopper(e.target.value)}
              className="w-full text-2xl font-bold text-stone-800 border-b-2 border-stone-200 focus:border-copper-500 outline-none py-2 bg-transparent"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-500 uppercase tracking-wide mb-2">
              Calories (kcal)
            </label>
            <input
              type="number"
              step="1"
              min="0"
              value={calories}
              onChange={(e) => setCalories(e.target.value)}
              className="w-full text-2xl font-bold text-stone-800 border-b-2 border-stone-200 focus:border-stone-500 outline-none py-2 bg-transparent"
            />
          </div>
        </div>

        <div className="flex gap-3">
          <button 
            onClick={onClose}
            className="flex-1 py-3 text-sm font-medium text-stone-600 bg-stone-100 rounded-xl hover:bg-stone-200 transition-colors"
          >
            Cancel
          </button>
          <button 
            onClick={handleSave}
            className="flex-1 py-3 text-sm font-bold text-white bg-stone-800 rounded-xl hover:bg-stone-700 shadow-lg transition-colors flex items-center justify-center gap-2"
          >
            <Check size={16} />
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );
};

export default EditModal;