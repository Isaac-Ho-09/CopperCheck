import React from 'react';
import { AlertTriangle, Info, CheckCircle, AlertOctagon, Undo2 } from 'lucide-react';
import { RiskLevel } from '../types';

interface CopperAlertModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUndo: () => void; // Function to remove the entry if user regrets it
  assessment: {
    riskLevel: RiskLevel;
    title: string;
    message: string;
    details?: string;
  };
}

const CopperAlertModal: React.FC<CopperAlertModalProps> = ({ isOpen, onClose, onUndo, assessment }) => {
  if (!isOpen) return null;

  const { riskLevel, title, message, details } = assessment;

  // Determine styles based on risk level
  let bgClass = 'bg-white';
  let icon = <Info size={32} className="text-stone-400" />;
  let buttonClass = 'bg-stone-800 hover:bg-stone-700';
  let titleClass = 'text-stone-800';

  switch (riskLevel) {
    case 'critical':
      bgClass = 'bg-rose-50 border-rose-100';
      icon = <AlertOctagon size={40} className="text-rose-600" />;
      buttonClass = 'bg-rose-600 hover:bg-rose-700 text-white';
      titleClass = 'text-rose-800';
      break;
    case 'high':
      bgClass = 'bg-orange-50 border-orange-100';
      icon = <AlertTriangle size={40} className="text-orange-500" />;
      buttonClass = 'bg-orange-500 hover:bg-orange-600 text-white';
      titleClass = 'text-orange-800';
      break;
    case 'moderate':
      bgClass = 'bg-amber-50 border-amber-100';
      icon = <Info size={40} className="text-amber-500" />;
      buttonClass = 'bg-amber-500 hover:bg-amber-600 text-white';
      titleClass = 'text-amber-800';
      break;
    case 'safe':
      bgClass = 'bg-emerald-50 border-emerald-100';
      icon = <CheckCircle size={40} className="text-emerald-500" />;
      buttonClass = 'bg-emerald-500 hover:bg-emerald-600 text-white';
      titleClass = 'text-emerald-800';
      break;
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className={`w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden animate-in slide-in-from-bottom-10 ${bgClass} border`}>
        <div className="p-6">
          <div className="flex justify-center mb-4">
             <div className="p-3 bg-white rounded-full shadow-sm">
                {icon}
             </div>
          </div>
          
          <h2 className={`text-xl font-bold text-center mb-2 ${titleClass}`}>
            {title}
          </h2>
          
          <p className="text-center text-stone-600 font-medium mb-3">
            {message}
          </p>

          {details && (
             <div className="bg-white/60 rounded-xl p-3 text-xs text-stone-500 text-center leading-relaxed mb-4">
               {details}
             </div>
          )}

          <div className="flex flex-col gap-3">
            <button 
              onClick={onClose}
              className={`w-full py-3.5 rounded-xl font-bold shadow-md transition-transform active:scale-95 ${buttonClass}`}
            >
              I Understand, Keep It
            </button>
            
            {(riskLevel === 'high' || riskLevel === 'critical') && (
              <button 
                onClick={onUndo}
                className="w-full py-3 rounded-xl font-semibold text-sm text-stone-500 hover:bg-black/5 hover:text-stone-700 transition-colors flex items-center justify-center gap-2"
              >
                <Undo2 size={16} />
                Undo (Don't Log This)
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CopperAlertModal;