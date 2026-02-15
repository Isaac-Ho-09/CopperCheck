import React, { useState, useEffect } from 'react';
import { Medication, MedicationLog } from '../types';
import { dataService } from '../services/dataService';
import { Pill, Clock, Plus, Trash2, Utensils, AlertTriangle, CheckCircle, Timer } from 'lucide-react';

interface MedicationViewProps {
  userId: string;
  lastFoodTimestamp: number; // To calculate "Safe to take meds"
}

const MedicationView: React.FC<MedicationViewProps> = ({ userId, lastFoodTimestamp }) => {
  const [meds, setMeds] = useState<Medication[]>([]);
  const [lastMedLog, setLastMedLog] = useState<MedicationLog | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [currentTime, setCurrentTime] = useState(Date.now());
  const [isLoading, setIsLoading] = useState(true);

  // Form State
  const [newName, setNewName] = useState('');
  const [newDosage, setNewDosage] = useState('');
  const [newInstructions, setNewInstructions] = useState('');
  const [newWaitBefore, setNewWaitBefore] = useState('60'); // Minutes
  const [newWaitAfter, setNewWaitAfter] = useState('120'); // Minutes

  useEffect(() => {
    loadData();
    // Update timer every minute
    const interval = setInterval(() => setCurrentTime(Date.now()), 1000 * 30);
    return () => clearInterval(interval);
  }, [userId]);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [loadedMeds, loadedLog] = await Promise.all([
        dataService.getMedications(userId),
        dataService.getLastMedLog(userId)
      ]);
      setMeds(loadedMeds);
      setLastMedLog(loadedLog);
    } catch (e) {
      console.error("Failed to load medication data", e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddMed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    const newMed: Medication = {
      id: crypto.randomUUID(),
      name: newName,
      dosage: newDosage,
      instructions: newInstructions,
      waitMinutesBeforeFood: parseInt(newWaitBefore) || 60,
      waitMinutesAfterFood: parseInt(newWaitAfter) || 120
    };

    // Optimistic Update
    setMeds(prev => [...prev, newMed]);
    setShowAddForm(false);
    resetForm();

    await dataService.addMedication(userId, newMed);
  };

  const handleDeleteMed = async (id: string) => {
    if (!confirm("Are you sure you want to delete this medication?")) return;
    setMeds(prev => prev.filter(m => m.id !== id));
    await dataService.deleteMedication(userId, id);
  };

  const handleTakeMed = async (med: Medication) => {
    const log: MedicationLog = {
      id: crypto.randomUUID(),
      medicationId: med.id,
      medicationName: med.name,
      timestamp: Date.now(),
      waitMinutesBeforeFood: med.waitMinutesBeforeFood
    };

    setLastMedLog(log);
    setCurrentTime(Date.now()); // Force refresh timers
    await dataService.logMedication(userId, log);
  };

  const resetForm = () => {
    setNewName('');
    setNewDosage('');
    setNewInstructions('');
    setNewWaitBefore('60');
    setNewWaitAfter('120');
  };

  // --- Logic for Timers ---
  
  // 1. Can I Eat? (Based on last Med Taken)
  // Logic: LastMedTime + Med.WaitBeforeFood > CurrentTime? Then Wait.
  let canEatTime = 0;
  let timeToEat = 0;
  let canEat = true;
  
  if (lastMedLog) {
    canEatTime = lastMedLog.timestamp + (lastMedLog.waitMinutesBeforeFood * 60 * 1000);
    timeToEat = canEatTime - currentTime;
    canEat = timeToEat <= 0;
  }

  // 2. Can I Take Meds? (Based on last Food Eaten)
  // Logic: LastFoodTime + MaxWaitAfterFood > CurrentTime? Then Wait.
  // We use the MAX wait time of all meds to be safe, or we could be med specific.
  // For simplicity, let's look at the most restrictive med in the list.
  const maxWaitAfterFood = meds.length > 0 ? Math.max(...meds.map(m => m.waitMinutesAfterFood)) : 120;
  const canTakeMedTime = lastFoodTimestamp + (maxWaitAfterFood * 60 * 1000);
  const timeToTakeMed = canTakeMedTime - currentTime;
  const canTakeMeds = timeToTakeMed <= 0;

  const formatDuration = (ms: number) => {
    if (ms <= 0) return "Now";
    const minutes = Math.ceil(ms / 60000);
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hrs > 0) return `${hrs}h ${mins}m`;
    return `${mins} min`;
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-24">
      
      {/* --- STATUS CARDS --- */}
      <div className="grid grid-cols-2 gap-4">
        
        {/* Can I Eat? Status */}
        <div className={`rounded-2xl p-4 border flex flex-col justify-between h-32 relative overflow-hidden ${canEat ? 'bg-emerald-50 border-emerald-100' : 'bg-rose-50 border-rose-100'}`}>
          <div className="flex items-start justify-between relative z-10">
             <Utensils className={canEat ? 'text-emerald-500' : 'text-rose-500'} size={20} />
             {!canEat && <Timer size={16} className="text-rose-400 animate-pulse" />}
          </div>
          <div className="relative z-10">
            <h3 className={`text-xs font-bold uppercase tracking-wide mb-1 ${canEat ? 'text-emerald-600' : 'text-rose-600'}`}>
              Safe to Eat?
            </h3>
            <p className={`text-xl font-bold ${canEat ? 'text-emerald-800' : 'text-rose-800'}`}>
              {canEat ? 'Yes' : formatDuration(timeToEat)}
            </p>
            {!canEat && (
              <p className="text-[10px] text-rose-500 leading-tight mt-1">
                Wait for {lastMedLog?.medicationName} to absorb.
              </p>
            )}
          </div>
          {/* Background decoration */}
          <div className={`absolute -bottom-4 -right-4 w-16 h-16 rounded-full opacity-10 ${canEat ? 'bg-emerald-500' : 'bg-rose-500'}`}></div>
        </div>

        {/* Can I Take Meds? Status */}
        <div className={`rounded-2xl p-4 border flex flex-col justify-between h-32 relative overflow-hidden ${canTakeMeds ? 'bg-emerald-50 border-emerald-100' : 'bg-amber-50 border-amber-100'}`}>
          <div className="flex items-start justify-between relative z-10">
             <Pill className={canTakeMeds ? 'text-emerald-500' : 'text-amber-500'} size={20} />
             {!canTakeMeds && <Timer size={16} className="text-amber-400 animate-pulse" />}
          </div>
          <div className="relative z-10">
            <h3 className={`text-xs font-bold uppercase tracking-wide mb-1 ${canTakeMeds ? 'text-emerald-600' : 'text-amber-600'}`}>
              Take Meds?
            </h3>
            <p className={`text-xl font-bold ${canTakeMeds ? 'text-emerald-800' : 'text-amber-800'}`}>
              {canTakeMeds ? 'Yes' : formatDuration(timeToTakeMed)}
            </p>
             {!canTakeMeds && (
              <p className="text-[10px] text-amber-600 leading-tight mt-1">
                Stomach not empty yet.
              </p>
            )}
          </div>
           {/* Background decoration */}
           <div className={`absolute -bottom-4 -right-4 w-16 h-16 rounded-full opacity-10 ${canTakeMeds ? 'bg-emerald-500' : 'bg-amber-500'}`}></div>
        </div>
      </div>

      {/* --- MEDICATION LIST --- */}
      <div>
        <div className="flex justify-between items-center mb-4 px-1">
           <h3 className="text-stone-800 font-bold text-lg">My Medications</h3>
           <button 
             onClick={() => setShowAddForm(!showAddForm)}
             className="text-copper-600 text-xs font-bold bg-copper-50 px-3 py-1.5 rounded-full hover:bg-copper-100 transition-colors flex items-center gap-1"
           >
             <Plus size={14} /> Add Med
           </button>
        </div>

        {showAddForm && (
          <form onSubmit={handleAddMed} className="bg-white p-5 rounded-2xl shadow-sm border border-stone-100 mb-6 animate-in slide-in-from-top-4">
             <h4 className="font-bold text-stone-700 mb-3 text-sm">Add New Medication</h4>
             
             <div className="space-y-3">
               <input 
                 className="w-full bg-stone-50 border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-copper-200"
                 placeholder="Medication Name (e.g., Penicillamine)"
                 value={newName}
                 onChange={e => setNewName(e.target.value)}
                 required
               />
               <input 
                 className="w-full bg-stone-50 border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-copper-200"
                 placeholder="Dosage (e.g., 250mg)"
                 value={newDosage}
                 onChange={e => setNewDosage(e.target.value)}
               />
               <input 
                 className="w-full bg-stone-50 border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-copper-200"
                 placeholder="Instructions (e.g., Take with water)"
                 value={newInstructions}
                 onChange={e => setNewInstructions(e.target.value)}
               />
               
               <div className="grid grid-cols-2 gap-3">
                 <div>
                   <label className="text-[10px] font-bold text-stone-400 uppercase">Wait AFTER Meds</label>
                   <div className="relative">
                      <input 
                        type="number" 
                        className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-copper-200"
                        value={newWaitBefore}
                        onChange={e => setNewWaitBefore(e.target.value)}
                      />
                      <span className="absolute right-3 top-2 text-xs text-stone-400">min</span>
                   </div>
                 </div>
                 <div>
                   <label className="text-[10px] font-bold text-stone-400 uppercase">Wait AFTER Food</label>
                   <div className="relative">
                      <input 
                        type="number" 
                        className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-copper-200"
                        value={newWaitAfter}
                        onChange={e => setNewWaitAfter(e.target.value)}
                      />
                       <span className="absolute right-3 top-2 text-xs text-stone-400">min</span>
                   </div>
                 </div>
               </div>

               <button type="submit" className="w-full bg-stone-800 text-white font-bold py-3 rounded-xl mt-2 hover:bg-stone-700 transition-colors">
                 Save Medication
               </button>
             </div>
          </form>
        )}

        <div className="space-y-3">
          {isLoading && <p className="text-center text-stone-400 text-sm py-4">Loading medications...</p>}
          
          {!isLoading && meds.length === 0 && !showAddForm && (
            <div className="text-center py-10 bg-white rounded-2xl border border-stone-100 border-dashed">
              <Pill className="mx-auto text-stone-300 mb-2" size={32} />
              <p className="text-stone-500 text-sm">No medications tracked yet.</p>
              <button onClick={() => setShowAddForm(true)} className="text-copper-600 font-bold text-sm mt-1">Add one now</button>
            </div>
          )}

          {meds.map(med => (
            <div key={med.id} className="bg-white p-4 rounded-xl shadow-sm border border-stone-100 flex items-center justify-between">
               <div className="flex-1">
                 <div className="flex items-center gap-2 mb-1">
                   <h4 className="font-bold text-stone-800">{med.name}</h4>
                   <span className="text-xs text-stone-500 bg-stone-100 px-2 py-0.5 rounded-md">{med.dosage}</span>
                 </div>
                 <div className="flex gap-3 text-[10px] text-stone-400 font-medium">
                    <span className="flex items-center gap-1"><Clock size={10} /> Fast: {med.waitMinutesBeforeFood}m</span>
                    <span className="flex items-center gap-1"><Utensils size={10} /> Wait: {med.waitMinutesAfterFood}m</span>
                 </div>
               </div>

               <div className="flex items-center gap-3">
                 <button 
                   onClick={() => handleDeleteMed(med.id)}
                   className="p-2 text-stone-300 hover:text-rose-500 transition-colors"
                 >
                   <Trash2 size={18} />
                 </button>
                 <button 
                   onClick={() => handleTakeMed(med)}
                   disabled={!canTakeMeds}
                   className={`px-4 py-2 rounded-xl text-sm font-bold shadow-sm transition-all flex items-center gap-1.5 ${
                     canTakeMeds 
                     ? 'bg-copper-600 text-white hover:bg-copper-700 active:scale-95' 
                     : 'bg-stone-200 text-stone-400 cursor-not-allowed'
                   }`}
                 >
                   {canTakeMeds ? 'Take' : 'Wait'}
                 </button>
               </div>
            </div>
          ))}
        </div>
      </div>
      
      {/* Rules Explanation */}
      <div className="bg-stone-100 rounded-xl p-4 text-xs text-stone-500 flex items-start gap-2 leading-relaxed">
         <AlertTriangle size={16} className="shrink-0 mt-0.5 text-stone-400" />
         <p>
           <strong>Standard Protocol:</strong> Taking chelators (like Penicillamine) usually requires an empty stomach. 
           Standard practice is 1 hour before eating, or 2 hours after eating. 
           Always follow your doctor's specific instructions.
         </p>
      </div>
    </div>
  );
};

export default MedicationView;