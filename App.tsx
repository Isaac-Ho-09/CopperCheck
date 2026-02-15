import React, { useState, useEffect } from 'react';
import { FoodEntry, ViewState, User, DisplayMode } from './types';
import { analyzeFoodEntry } from './services/geminiService';
import { authService } from './services/authService';
import { dataService } from './services/dataService';
import { isSupabaseConfigured } from './services/supabase';
import { copperService } from './services/copperService'; // Import Logic Engine
import ProgressBar from './components/ProgressBar';
import FoodList from './components/FoodList';
import EditModal from './components/EditModal';
import HistoryView from './components/HistoryView';
import AuthView from './components/AuthView';
import PhotoAnalysisModal from './components/PhotoAnalysisModal';
import CalorieCalculatorModal from './components/CalorieCalculatorModal';
import MedicationView from './components/MedicationView';
import SplashScreen from './components/SplashScreen';
import CopperAlertModal from './components/CopperAlertModal'; // Import Alert UI
import Logo from './components/Logo';
import { 
  Plus, 
  LayoutDashboard, 
  History, 
  Settings, 
  Utensils, 
  Info,
  ChevronRight,
  Loader2,
  X,
  LogOut,
  Cloud,
  CloudOff,
  AlertTriangle,
  Camera,
  Calculator,
  Pill
} from 'lucide-react';

// Helper to get local date string YYYY-MM-DD
const getLocalDateKey = (d: Date = new Date()) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

function App() {
  // Auth State
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAuthChecking, setIsAuthChecking] = useState(true);
  const [showSplash, setShowSplash] = useState(true);

  // App State
  const [entries, setEntries] = useState<FoodEntry[]>([]);
  const [dailyLimit, setDailyLimit] = useState<number>(1.0);
  const [calorieLimit, setCalorieLimit] = useState<number>(2000);
  const [view, setView] = useState<ViewState>('dashboard');
  const [displayMode, setDisplayMode] = useState<DisplayMode>('copper');
  
  const [inputText, setInputText] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [editingEntry, setEditingEntry] = useState<FoodEntry | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showCameraModal, setShowCameraModal] = useState(false);
  const [showCalculator, setShowCalculator] = useState(false);
  const [showDisclaimer, setShowDisclaimer] = useState(true);
  
  // Alert State
  const [alertAssessment, setAlertAssessment] = useState<any | null>(null);
  const [lastAddedEntryId, setLastAddedEntryId] = useState<string | null>(null);

  // New: Global Error State
  const [dbError, setDbError] = useState<string | null>(null);

  // 1. Splash Screen Timer & Auth Check
  useEffect(() => {
    // Minimum splash time of 2.5 seconds
    const timer = setTimeout(() => {
      setShowSplash(false);
    }, 2500);

    const checkSession = async () => {
      try {
        const user = await authService.getUser();
        if (user) {
          setCurrentUser(user);
        }
      } catch (e) {
        console.error("Session check failed", e);
      } finally {
        setIsAuthChecking(false);
      }
    };
    checkSession();

    return () => clearTimeout(timer);
  }, []);

  // 2. Load data whenever currentUser changes
  useEffect(() => {
    if (!currentUser) return;

    const loadData = async () => {
      setDbError(null);
      try {
        const [loadedEntries, loadedSettings] = await Promise.all([
          dataService.getEntries(currentUser.id),
          dataService.getSettings(currentUser.id)
        ]);
        
        setEntries(loadedEntries);
        setDailyLimit(loadedSettings.dailyLimit);
        setCalorieLimit(loadedSettings.calorieLimit);
        setShowDisclaimer(loadedSettings.showDisclaimer);
      } catch (e: any) {
        console.error("Failed to load user data", e);
        if (e.code === '42P01') {
           setDbError("Database tables missing. Please run the SQL schema.");
        } else if (e.message?.includes('fetch')) {
           setDbError("Connection failed. Check your network or Supabase URL.");
        } else {
           setDbError("Unable to load data from cloud.");
        }
      }
    };

    loadData();
    setView('dashboard');
  }, [currentUser]);

  // Derived State for Dashboard
  const todayStr = getLocalDateKey();
  const todayEntries = entries.filter(e => getLocalDateKey(new Date(e.timestamp)) === todayStr);
  const todayCopperTotal = todayEntries.reduce((acc, curr) => acc + curr.copperAmount, 0);
  const todayCalorieTotal = todayEntries.reduce((acc, curr) => acc + curr.calories, 0);

  // Calculate Last Food Timestamp (across all history) for Medication View
  const lastFoodTimestamp = entries.length > 0 
    ? Math.max(...entries.map(e => e.timestamp)) 
    : 0;

  // Handlers
  const handleLogout = async () => {
    await authService.logout();
    setCurrentUser(null);
    setEntries([]); 
    setDbError(null);
  };

  // Generic Save Entry Function (Used by Manual Text and Camera)
  const saveEntry = async (entryData: Partial<FoodEntry>) => {
    if (!currentUser) return;

    // 1. Logic Check for Alerts
    // We calculate the assessment BEFORE saving to decide the riskLevel
    const assessment = copperService.assessRisk(
      entryData.foodName || "Unknown",
      entryData.copperAmount || 0,
      todayCopperTotal,
      dailyLimit
    );

    const newId = crypto.randomUUID();

    // If moderate or higher, trigger the alert modal
    if (assessment.riskLevel !== 'safe') {
      setAlertAssessment(assessment);
      setLastAddedEntryId(newId); // Track ID so we can undo if needed
    }

    const newEntry: FoodEntry = {
      id: newId,
      timestamp: Date.now(),
      dateStr: getLocalDateKey(),
      originalInput: entryData.originalInput || "Unknown Input",
      foodName: entryData.foodName || "Unknown Food",
      copperAmount: entryData.copperAmount || 0,
      calories: entryData.calories || 0,
      confidence: entryData.confidence || "low",
      reasoning: entryData.reasoning || "",
      isManualOverride: false,
      riskLevel: assessment.riskLevel
    };

    // 2. Optimistic UI Update
    setEntries(prev => [...prev, newEntry]);
    
    // 3. Persist to DB
    try {
      await dataService.addEntry(currentUser.id, newEntry);
      setDbError(null);
    } catch (e) {
      console.error("Failed to save entry", e);
      // 4. Rollback
      setEntries(prev => prev.filter(entry => entry.id !== newEntry.id));
      alert("Could not save entry to database. Please check your connection.");
    }
  };

  // Handle Undo from Alert Modal
  const handleUndoEntry = async () => {
    if (!lastAddedEntryId || !currentUser) return;

    // 1. Optimistic UI Rollback
    setEntries(prev => prev.filter(e => e.id !== lastAddedEntryId));
    setAlertAssessment(null);
    setLastAddedEntryId(null);

    // 2. Persist Rollback
    try {
      await dataService.deleteEntry(currentUser.id, lastAddedEntryId);
    } catch (e) {
      console.error("Undo failed", e);
    }
  };

  const handleAnalyze = async () => {
    if (!inputText.trim() || !currentUser) return;
    
    setIsAnalyzing(true);
    const result = await analyzeFoodEntry(inputText);
    
    await saveEntry({
      originalInput: inputText,
      foodName: result.foodName,
      copperAmount: result.copperAmount,
      calories: result.calories,
      confidence: result.confidence,
      reasoning: result.reasoning
    });
    
    setIsAnalyzing(false);
    setInputText('');
    setShowAddModal(false);
  };

  const handleDelete = async (id: string) => {
    if (!currentUser) return;
    
    const previousEntries = [...entries];
    
    // 1. Optimistic UI Update
    setEntries(prev => prev.filter(e => e.id !== id));
    
    // 2. Persist
    try {
      await dataService.deleteEntry(currentUser.id, id);
    } catch (e) {
      console.error("Delete failed", e);
      // 3. Rollback
      setEntries(previousEntries);
      alert("Could not delete entry. Please check your connection.");
    }
  };

  const handleEdit = async (id: string, newCopper: number, newCalories: number) => {
    if (!currentUser) return;
    
    const targetEntry = entries.find(e => e.id === id);
    if (!targetEntry) return;

    // Re-assess risk if values changed
    // Note: We assess against the total *minus* the old value + new value
    const currentTotalWithoutEntry = todayCopperTotal - targetEntry.copperAmount;
    const assessment = copperService.assessRisk(
      targetEntry.foodName,
      newCopper,
      currentTotalWithoutEntry,
      dailyLimit
    );

    const updatedEntry: FoodEntry = { 
      ...targetEntry, 
      copperAmount: newCopper, 
      calories: newCalories,
      isManualOverride: true, 
      reasoning: 'Manually adjusted by user.',
      riskLevel: assessment.riskLevel
    };

    const previousEntries = [...entries];

    // 1. Optimistic Update
    setEntries(prev => prev.map(e => e.id === id ? updatedEntry : e));
    
    // 2. Persist
    try {
      await dataService.updateEntry(currentUser.id, updatedEntry);
    } catch (e) {
      console.error("Update failed", e);
      // 3. Rollback
      setEntries(previousEntries);
      alert("Could not update entry. Please check your connection.");
    }
  };

  const handleLimitChange = async (newLimit: number, newCalorieLimit: number) => {
    if (!currentUser) return;
    
    setDailyLimit(newLimit);
    setCalorieLimit(newCalorieLimit);
    
    try {
      await dataService.saveSettings(currentUser.id, { 
        dailyLimit: newLimit, 
        calorieLimit: newCalorieLimit, 
        showDisclaimer 
      });
    } catch (e) {
      console.error("Settings save failed", e);
    }
  };

  const quickAdd = (text: string) => {
    setInputText(text);
  };

  // Render Splash Screen until min time passed AND auth check done
  if (showSplash || isAuthChecking) {
    return <SplashScreen />;
  }

  // If not logged in, show AuthView
  if (!currentUser) {
    return <AuthView onAuthSuccess={setCurrentUser} />;
  }

  // Render Helpers
  const renderDashboard = () => (
    <div className="space-y-6 animate-in fade-in duration-500">
      
      {/* Mode Toggle */}
      <div className="flex justify-center mb-2">
         <div className="bg-stone-100 p-1 rounded-full flex gap-1">
            <button
              onClick={() => setDisplayMode('copper')}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${displayMode === 'copper' ? 'bg-white shadow-sm text-copper-600' : 'text-stone-400'}`}
            >
              Copper
            </button>
            <button
              onClick={() => setDisplayMode('calories')}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${displayMode === 'calories' ? 'bg-white shadow-sm text-stone-700' : 'text-stone-400'}`}
            >
              Calories
            </button>
         </div>
      </div>

      {/* DB Error Banner */}
      {dbError && (
        <div className="bg-rose-50 text-rose-700 px-4 py-3 rounded-xl border border-rose-100 flex items-start gap-3 text-sm">
           <AlertTriangle className="shrink-0 mt-0.5" size={16} />
           <div>
             <p className="font-bold">Sync Error</p>
             <p>{dbError}</p>
           </div>
        </div>
      )}

      {/* Tracker Card */}
      <div className="bg-white rounded-3xl p-6 shadow-sm border border-stone-100">
        <h2 className="text-stone-500 font-medium text-sm uppercase tracking-wider mb-4">Today's Intake</h2>
        <ProgressBar 
          current={displayMode === 'copper' ? todayCopperTotal : todayCalorieTotal} 
          limit={displayMode === 'copper' ? dailyLimit : calorieLimit} 
          unit={displayMode === 'copper' ? 'mg' : 'kcal'}
          label={displayMode === 'copper' ? 'Daily Goal' : 'Calorie Goal'}
        />
      </div>

      {/* Quick Actions */}
      {todayEntries.length === 0 && (
        <div className="py-4">
           <h3 className="text-stone-400 text-xs font-semibold uppercase mb-3 px-1">Quick Add Examples</h3>
           <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
              {['1 banana', '2oz dark chocolate', 'Grilled salmon filet', 'Handful of almonds'].map(item => (
                <button 
                  key={item}
                  onClick={() => { setShowAddModal(true); quickAdd(item); }}
                  className="whitespace-nowrap px-4 py-2 bg-white border border-stone-200 rounded-full text-sm text-stone-600 hover:border-copper-300 hover:text-copper-700 transition-colors"
                >
                  {item}
                </button>
              ))}
           </div>
        </div>
      )}

      {/* List */}
      <div>
        <div className="flex justify-between items-center mb-4 px-1">
           <h3 className="text-stone-800 font-bold text-lg">Daily Log</h3>
           <span className="text-xs font-medium text-stone-400 bg-stone-100 px-2 py-1 rounded-full">{todayEntries.length} items</span>
        </div>
        <FoodList 
          entries={todayEntries} 
          mode={displayMode}
          onDelete={handleDelete} 
          onEdit={setEditingEntry} 
        />
      </div>
    </div>
  );

  const renderSettings = () => (
    <div className="space-y-6 p-4 animate-in fade-in slide-in-from-right-4 duration-300">
       <div className="flex items-center gap-4 mb-2">
         <div className="w-12 h-12 rounded-full bg-stone-200 flex items-center justify-center text-stone-500 font-bold text-lg">
           {currentUser.name.charAt(0).toUpperCase()}
         </div>
         <div className="flex-1">
           <h2 className="text-stone-800 font-bold">{currentUser.name}</h2>
           <p className="text-stone-400 text-xs">{currentUser.email}</p>
         </div>
       </div>
       
       {/* Sync Status Badge */}
       <div className={`flex items-center gap-2 text-xs font-bold px-4 py-2 rounded-lg ${isSupabaseConfigured ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-200 text-stone-500'}`}>
          {isSupabaseConfigured ? <Cloud size={14} /> : <CloudOff size={14} />}
          {isSupabaseConfigured ? 'Cloud Sync Active' : 'Local Storage Only (No Sync)'}
       </div>
       
       {dbError && (
         <div className="text-rose-500 text-xs font-medium px-1">
            Error: {dbError}
         </div>
       )}

       <div className="bg-white rounded-2xl p-6 shadow-sm border border-stone-100">
          <h2 className="font-bold text-stone-800 text-lg mb-4">Goals</h2>
          
          <div className="mb-4">
            <label className="block text-sm text-stone-600 mb-2">Daily Copper Limit (mg)</label>
            <input 
              type="number" 
              step="0.1"
              value={dailyLimit}
              onChange={(e) => handleLimitChange(parseFloat(e.target.value), calorieLimit)}
              className="w-full text-xl font-semibold bg-stone-50 border border-stone-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-copper-400 focus:outline-none"
            />
          </div>

          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="block text-sm text-stone-600">Daily Calorie Limit (kcal)</label>
              <button 
                onClick={() => setShowCalculator(true)}
                className="flex items-center gap-1.5 text-xs text-stone-500 bg-stone-100 px-3 py-1.5 rounded-lg hover:bg-stone-200 transition-colors font-medium"
              >
                <Calculator size={14} />
                Calculate
              </button>
            </div>
            <input 
              type="number" 
              step="10"
              value={calorieLimit}
              onChange={(e) => handleLimitChange(dailyLimit, parseFloat(e.target.value))}
              className="w-full text-xl font-semibold bg-stone-50 border border-stone-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-stone-400 focus:outline-none"
            />
          </div>
       </div>

       <div className="bg-copper-50 rounded-2xl p-6 border border-copper-100">
          <div className="flex items-start gap-3">
            <Info className="text-copper-600 mt-0.5" size={20} />
            <div>
              <h3 className="font-bold text-copper-800 mb-1">About CopperCheck</h3>
              <p className="text-sm text-copper-800 leading-relaxed">
                This app uses AI to estimate copper and calorie content. Estimates are <strong>approximations only</strong>. 
                Always verify with a professional.
              </p>
            </div>
          </div>
       </div>

       <button 
        onClick={handleLogout}
        className="w-full py-4 text-stone-600 font-medium bg-stone-100 rounded-xl hover:bg-stone-200 transition-colors flex items-center justify-center gap-2"
       >
         <LogOut size={18} />
         Sign Out
       </button>
    </div>
  );

  return (
    <div className="flex flex-col h-full bg-stone-50 max-w-md mx-auto shadow-2xl overflow-hidden relative pt-safe-top">
      
      {/* Header */}
      <header className="bg-white px-6 py-4 flex justify-between items-center sticky top-0 z-10 border-b border-stone-100">
        <div>
          <h1 className="text-2xl font-bold text-stone-800 tracking-tight flex items-center gap-2">
            CopperCheck
            <div className="w-2 h-2 rounded-full bg-copper-500"></div>
          </h1>
          <p className="text-xs text-stone-400 font-medium">{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</p>
        </div>
        <button 
          onClick={() => setView('settings')}
          className="p-2 text-stone-400 hover:text-stone-600 hover:bg-stone-50 rounded-full transition-all"
        >
          <Settings size={20} />
        </button>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto p-4 scrollbar-hide pb-32">
        {showDisclaimer && view === 'dashboard' && (
          <div className="bg-stone-800 text-stone-300 p-4 rounded-xl text-xs mb-6 flex justify-between items-start gap-4 animate-in slide-in-from-top-4">
            <p>Estimates are for tracking trends only. Always verify critical values.</p>
            <button onClick={() => setShowDisclaimer(false)} className="text-white hover:text-copper-200">
              <X size={14} />
            </button>
          </div>
        )}

        {view === 'dashboard' && renderDashboard()}
        {view === 'medication' && (
          <MedicationView 
            userId={currentUser.id} 
            lastFoodTimestamp={lastFoodTimestamp} 
          />
        )}
        {view === 'history' && (
          <HistoryView 
             entries={entries} 
             dailyLimit={dailyLimit} 
             calorieLimit={calorieLimit}
             mode={displayMode}
             onDelete={handleDelete}
             onEdit={setEditingEntry}
             onModeToggle={setDisplayMode}
          />
        )}
        {view === 'settings' && renderSettings()}
      </main>

      {/* Floating Action Buttons */}
      {view === 'dashboard' && (
        <div className="absolute bottom-32 right-6 z-20 pb-safe-bottom flex flex-col gap-4">
          {/* Camera Button */}
          <button 
            onClick={() => setShowCameraModal(true)}
            className="bg-copper-600 text-white p-4 rounded-full shadow-lg shadow-copper-200 hover:scale-105 active:scale-95 transition-all duration-300 flex items-center justify-center"
          >
            <Camera size={28} />
          </button>

          {/* Text Add Button */}
          <button 
            onClick={() => setShowAddModal(true)}
            className="bg-stone-800 text-white p-4 rounded-full shadow-lg shadow-stone-300 hover:scale-105 active:scale-95 transition-all duration-300 flex items-center justify-center"
          >
            <Plus size={28} />
          </button>
        </div>
      )}

      {/* Bottom Navigation */}
      <nav className="bg-white border-t border-stone-100 px-6 py-4 flex justify-between items-center sticky bottom-0 z-30 pb-safe-bottom">
        <button 
          onClick={() => setView('dashboard')}
          className={`flex flex-col items-center gap-1 flex-1 ${view === 'dashboard' ? 'text-copper-700' : 'text-stone-400'}`}
        >
          <LayoutDashboard size={24} strokeWidth={view === 'dashboard' ? 2.5 : 2} />
          <span className="text-[10px] font-medium">Daily</span>
        </button>
        
        <button 
          onClick={() => setView('medication')}
          className={`flex flex-col items-center gap-1 flex-1 ${view === 'medication' ? 'text-copper-700' : 'text-stone-400'}`}
        >
          <Pill size={24} strokeWidth={view === 'medication' ? 2.5 : 2} />
          <span className="text-[10px] font-medium">Meds</span>
        </button>

        <button 
          onClick={() => setView('history')}
          className={`flex flex-col items-center gap-1 flex-1 ${view === 'history' ? 'text-copper-700' : 'text-stone-400'}`}
        >
          <History size={24} strokeWidth={view === 'history' ? 2.5 : 2} />
          <span className="text-[10px] font-medium">Trends</span>
        </button>
      </nav>

      {/* Manual Add Food Modal Overlay */}
      {showAddModal && (
        <div className="absolute inset-0 z-50 bg-stone-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center animate-in fade-in duration-200">
          <div className="bg-white w-full h-[80%] sm:h-auto sm:max-w-sm sm:rounded-2xl rounded-t-3xl p-6 shadow-2xl animate-in slide-in-from-bottom-10 duration-300 flex flex-col pb-safe-bottom">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold text-stone-800 flex items-center gap-2">
                <Utensils className="text-copper-500" size={20} />
                Log Food
              </h2>
              <button 
                onClick={() => { setShowAddModal(false); setInputText(''); }}
                className="p-2 bg-stone-100 rounded-full hover:bg-stone-200 text-stone-500"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 flex flex-col">
              <textarea
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Describe your meal... e.g. '1 cup cooked mushrooms' or 'grilled chicken sandwich'"
                className="w-full flex-1 bg-stone-50 rounded-xl p-4 text-stone-800 placeholder-stone-400 resize-none focus:ring-2 focus:ring-copper-200 focus:outline-none mb-4 text-base"
                autoFocus
                style={{ fontSize: '16px' }}
              />
              
              <button
                disabled={!inputText.trim() || isAnalyzing}
                onClick={handleAnalyze}
                className="w-full bg-stone-800 text-white py-4 rounded-xl font-bold text-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 hover:bg-stone-700 transition-colors"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 size={20} className="animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    Analyze Content
                    <ChevronRight size={20} />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      <EditModal 
        entry={editingEntry} 
        onClose={() => setEditingEntry(null)} 
        onSave={handleEdit} 
      />

      {/* Camera Analysis Modal */}
      {showCameraModal && (
        <PhotoAnalysisModal
          onClose={() => setShowCameraModal(false)}
          onSave={(entryData) => saveEntry(entryData)}
        />
      )}

      {/* Calorie Calculator Modal */}
      {showCalculator && (
        <CalorieCalculatorModal 
          onClose={() => setShowCalculator(false)}
          onSave={(newLimit) => handleLimitChange(dailyLimit, newLimit)}
          currentLimit={calorieLimit}
        />
      )}

      {/* Copper Alert Modal */}
      {alertAssessment && (
        <CopperAlertModal 
          isOpen={!!alertAssessment}
          onClose={() => setAlertAssessment(null)}
          onUndo={handleUndoEntry}
          assessment={alertAssessment}
        />
      )}
    </div>
  );
}

export default App;