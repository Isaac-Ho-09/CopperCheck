import React, { useMemo, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, ReferenceLine, CartesianGrid } from 'recharts';
import { FoodEntry, DisplayMode } from '../types';
import { ChevronLeft, ChevronRight, X, Utensils, Maximize2, TrendingUp, AlertCircle, Calendar } from 'lucide-react';
import FoodList from './FoodList';

interface HistoryViewProps {
  entries: FoodEntry[];
  dailyLimit: number;
  calorieLimit: number;
  mode: DisplayMode;
  onDelete: (id: string) => void;
  onEdit: (entry: FoodEntry) => void;
  onModeToggle: (mode: DisplayMode) => void;
}

// Helper to get local date string YYYY-MM-DD
const getLocalDateKey = (d: Date = new Date()) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const HistoryView: React.FC<HistoryViewProps> = ({ 
  entries, 
  dailyLimit, 
  calorieLimit,
  mode,
  onDelete, 
  onEdit,
  onModeToggle
}) => {
  const [currentMonthDate, setCurrentMonthDate] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [isGraphFullScreen, setIsGraphFullScreen] = useState(false);

  // Constants based on mode
  const activeLimit = mode === 'copper' ? dailyLimit : calorieLimit;
  const unit = mode === 'copper' ? 'mg' : 'kcal';
  const colorSafe = mode === 'copper' ? '#10b981' : '#10b981'; // Green
  const colorWarn = '#fbbf24'; // Yellow
  const colorDanger = '#f43f5e'; // Red

  // Helper to format values based on mode (decimals for copper, integers for calories)
  const formatValue = (val: number) => {
    if (mode === 'copper') return val.toFixed(2);
    return Math.round(val).toLocaleString();
  };

  // --- Graph Data (Last 7 Days) ---
  const graphData = useMemo(() => {
    const days = [];
    const now = new Date();
    
    // Generate keys for the last 7 days (including today)
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      days.push(getLocalDateKey(d));
    }

    // Map each day to its total intake
    return days.map(dateStr => {
       const total = entries
         .filter(e => {
             const eDate = new Date(e.timestamp);
             return getLocalDateKey(eDate) === dateStr;
         })
         .reduce((acc, curr) => acc + (mode === 'copper' ? curr.copperAmount : curr.calories), 0);
       
       const dObj = new Date(dateStr + 'T00:00:00');

       return {
         date: dateStr,
         displayDate: dObj.toLocaleDateString('en-US', { weekday: 'short' }),
         fullDate: `${dObj.getMonth() + 1}.${dObj.getDate()}`,
         total
       };
    });
  }, [entries, mode]);

  // Statistics Calculation
  const weeklyAverage = graphData.reduce((acc, curr) => acc + curr.total, 0) / 7;
  const weeklyTotal = graphData.reduce((acc, curr) => acc + curr.total, 0);
  const maxDayValue = Math.max(...graphData.map(d => d.total));

  // --- Calendar Data (Current Month) ---
  const calendarData = useMemo(() => {
    const year = currentMonthDate.getFullYear();
    const month = currentMonthDate.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const startDayOfWeek = new Date(year, month, 1).getDay(); // 0 = Sunday

    const monthlyEntries: Record<string, number> = {};
    entries.forEach(entry => {
      const entryDate = new Date(entry.timestamp);
      if (entryDate.getFullYear() === year && entryDate.getMonth() === month) {
        const localDateKey = getLocalDateKey(entryDate);
        if (!monthlyEntries[localDateKey]) monthlyEntries[localDateKey] = 0;
        monthlyEntries[localDateKey] += (mode === 'copper' ? entry.copperAmount : entry.calories);
      }
    });

    const cells = [];
    for (let i = 0; i < startDayOfWeek; i++) {
      cells.push({ type: 'empty', key: `empty-${i}` });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(year, month, d);
      const dateStr = getLocalDateKey(date);
      
      const total = monthlyEntries[dateStr] || 0;
      const hasEntries = !!monthlyEntries[dateStr];
      
      let statusColor = 'bg-stone-50 text-stone-400';
      if (hasEntries) {
         if (total > activeLimit) statusColor = 'bg-rose-100 text-rose-700 font-bold';
         else if (total > activeLimit * 0.8) statusColor = 'bg-amber-100 text-amber-700 font-bold';
         else statusColor = 'bg-emerald-100 text-emerald-700 font-bold';
      }

      cells.push({
        type: 'day',
        day: d,
        dateStr,
        total,
        hasEntries,
        statusColor,
        key: dateStr
      });
    }

    return cells;
  }, [currentMonthDate, entries, activeLimit, mode]);

  // --- Handlers ---
  const prevMonth = () => {
    const newDate = new Date(currentMonthDate);
    newDate.setMonth(newDate.getMonth() - 1);
    setCurrentMonthDate(newDate);
  };

  const nextMonth = () => {
    const newDate = new Date(currentMonthDate);
    newDate.setMonth(newDate.getMonth() + 1);
    setCurrentMonthDate(newDate);
  };

  const selectedDayEntries = useMemo(() => {
    if (!selectedDay) return [];
    return entries.filter(e => getLocalDateKey(new Date(e.timestamp)) === selectedDay);
  }, [selectedDay, entries]);

  const selectedDayTotal = selectedDayEntries.reduce((acc, curr) => 
    acc + (mode === 'copper' ? curr.copperAmount : curr.calories), 0);

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20">
      
      {/* Mode Toggle in History Header */}
      <div className="flex justify-center mb-2">
         <div className="bg-stone-100 p-1 rounded-full flex gap-1">
            <button
              onClick={() => onModeToggle('copper')}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${mode === 'copper' ? 'bg-white shadow-sm text-copper-600' : 'text-stone-400'}`}
            >
              Copper
            </button>
            <button
              onClick={() => onModeToggle('calories')}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${mode === 'calories' ? 'bg-white shadow-sm text-stone-700' : 'text-stone-400'}`}
            >
              Calories
            </button>
         </div>
      </div>

      {/* 1. TRENDS GRAPH (Small View) */}
      <div className="bg-white p-5 rounded-2xl shadow-sm border border-stone-100 relative group">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-bold text-stone-800">7-Day Trend</h2>
          <div className="flex items-center gap-4">
             {/* Legend */}
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-0.5 bg-stone-400 border-t border-dashed border-stone-400"></div>
              <span className="text-xs text-stone-500 font-medium">Limit</span>
            </div>
            
            {/* Expand Button */}
            <button 
              onClick={() => setIsGraphFullScreen(true)}
              className="p-1.5 bg-stone-50 hover:bg-stone-100 text-stone-400 hover:text-stone-600 rounded-lg transition-colors"
            >
              <Maximize2 size={18} />
            </button>
          </div>
        </div>

        <div className="h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart 
              data={graphData} 
              margin={{ top: 20, right: 0, left: 0, bottom: 0 }}
              barCategoryGap="20%"
            >
              <XAxis 
                dataKey="displayDate" 
                tick={{ fontSize: 10, fill: '#78716c' }} 
                axisLine={false} 
                tickLine={false}
                interval={0} 
                padding={{ left: 10, right: 10 }}
              />
              <YAxis 
                hide 
                domain={[0, (dataMax: number) => Math.max(dataMax, activeLimit * 1.2)]} 
              />
              <Tooltip 
                cursor={{ fill: '#f5f5f4' }}
                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                labelStyle={{ color: '#78716c', fontSize: '12px', marginBottom: '4px' }}
                formatter={(value: number) => [`${formatValue(value)} ${unit}`, mode === 'copper' ? 'Copper' : 'Calories']}
              />
              
              <Bar dataKey="total" radius={[4, 4, 0, 0]} maxBarSize={32}>
                {graphData.map((entry, index) => (
                  <Cell 
                    key={`cell-${index}`} 
                    fill={entry.total > activeLimit ? colorDanger : (entry.total > activeLimit * 0.8 ? colorWarn : colorSafe)} 
                  />
                ))}
              </Bar>

              <ReferenceLine 
                y={activeLimit} 
                stroke="#78716c" 
                strokeDasharray="4 4" 
                strokeWidth={1.5}
              />
              <ReferenceLine 
                y={weeklyAverage} 
                stroke="#0ea5e9" 
                strokeDasharray="3 3" 
                strokeWidth={1.5}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* FULL SCREEN GRAPH MODAL */}
      {isGraphFullScreen && (
        <div className="fixed inset-0 z-[60] bg-white flex flex-col animate-in slide-in-from-bottom-5 duration-300">
          
          {/* Header */}
          <div className="px-6 py-4 border-b border-stone-100 flex justify-between items-center bg-stone-50">
            <div>
              <h2 className="text-xl font-bold text-stone-800 flex items-center gap-2">
                <TrendingUp className={mode === 'copper' ? 'text-copper-600' : 'text-stone-600'} size={24} />
                {mode === 'copper' ? 'Copper' : 'Calories'} Trends
              </h2>
              <p className="text-xs text-stone-500">Last 7 Days Analysis</p>
            </div>
            <button 
              onClick={() => setIsGraphFullScreen(false)}
              className="p-2 bg-white rounded-full text-stone-500 hover:text-stone-800 shadow-sm border border-stone-100"
            >
              <X size={24} />
            </button>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-2 gap-4 p-6 bg-stone-50 border-b border-stone-100">
             <div className="bg-white p-4 rounded-xl shadow-sm border border-stone-100">
                <div className="flex items-center gap-2 text-stone-400 mb-1">
                  <AlertCircle size={14} />
                  <span className="text-xs font-semibold uppercase tracking-wide">Daily Limit</span>
                </div>
                <div className="text-2xl font-bold text-stone-800">{activeLimit.toLocaleString()} <span className="text-sm font-medium text-stone-400">{unit}</span></div>
             </div>
             
             <div className="bg-white p-4 rounded-xl shadow-sm border border-stone-100">
                <div className="flex items-center gap-2 text-sky-500 mb-1">
                  <TrendingUp size={14} />
                  <span className="text-xs font-semibold uppercase tracking-wide">7-Day Avg</span>
                </div>
                <div className="text-2xl font-bold text-stone-800">{formatValue(weeklyAverage)} <span className="text-sm font-medium text-stone-400">{unit}</span></div>
             </div>

             <div className="bg-white p-4 rounded-xl shadow-sm border border-stone-100">
                <div className="flex items-center gap-2 text-stone-400 mb-1">
                  <Utensils size={14} />
                  <span className="text-xs font-semibold uppercase tracking-wide">Total</span>
                </div>
                <div className="text-2xl font-bold text-stone-800">{formatValue(weeklyTotal)} <span className="text-sm font-medium text-stone-400">{unit}</span></div>
             </div>

             <div className="bg-white p-4 rounded-xl shadow-sm border border-stone-100">
                <div className="flex items-center gap-2 text-stone-400 mb-1">
                  <Calendar size={14} />
                  <span className="text-xs font-semibold uppercase tracking-wide">Highest Day</span>
                </div>
                <div className={`text-2xl font-bold ${maxDayValue > activeLimit ? 'text-rose-600' : 'text-stone-800'}`}>
                   {formatValue(maxDayValue)} <span className="text-sm font-medium text-stone-400">{unit}</span>
                </div>
             </div>
          </div>

          {/* Large Graph */}
          <div className="flex-1 p-6 flex flex-col justify-center">
            <h3 className="text-sm font-semibold text-stone-400 mb-4 text-center">Intake vs Limit (Last 7 Days)</h3>
            <div className="w-full h-[50vh]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart 
                  data={graphData} 
                  margin={{ top: 20, right: 30, left: 0, bottom: 20 }}
                  barCategoryGap="25%"
                >
                  <CartesianGrid vertical={false} stroke="#e7e5e4" strokeDasharray="3 3" />
                  <XAxis 
                    dataKey="fullDate" 
                    tick={{ fontSize: 12, fill: '#78716c' }} 
                    axisLine={{ stroke: '#e7e5e4' }}
                    tickLine={false}
                    interval={0}
                    height={50}
                    label={{ value: 'Date', position: 'insideBottom', offset: -5, fill: '#a8a29e', fontSize: 12, fontWeight: 500 }}
                  />
                  <YAxis 
                    tick={{ fontSize: 12, fill: '#78716c' }} 
                    axisLine={false}
                    tickLine={false}
                    domain={[0, (dataMax: number) => Math.max(dataMax, activeLimit * 1.5)]}
                  />
                  <Tooltip 
                    cursor={{ fill: '#f5f5f4' }}
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', padding: '12px 16px' }}
                    labelStyle={{ color: '#57534e', fontSize: '14px', fontWeight: 'bold', marginBottom: '8px' }}
                    formatter={(value: number) => [`${formatValue(value)} ${unit}`, mode === 'copper' ? 'Copper' : 'Calories']}
                  />
                  
                  <Bar dataKey="total" radius={[6, 6, 0, 0]}>
                    {graphData.map((entry, index) => (
                      <Cell 
                        key={`cell-${index}`} 
                        fill={entry.total > activeLimit ? colorDanger : (entry.total > activeLimit * 0.8 ? colorWarn : colorSafe)} 
                      />
                    ))}
                  </Bar>

                  {/* Limit Line with Label */}
                  <ReferenceLine 
                    y={activeLimit} 
                    stroke="#78716c" 
                    strokeDasharray="4 4" 
                    strokeWidth={2}
                    label={{ value: `Limit: ${activeLimit}${unit}`, position: 'insideTopLeft', fill: '#78716c', fontSize: 12, fontWeight: 600 }}
                  />
                  
                  {/* Average Line with Label */}
                  <ReferenceLine 
                    y={weeklyAverage} 
                    stroke="#0ea5e9" 
                    strokeDasharray="3 3" 
                    strokeWidth={2}
                    label={{ value: `Avg: ${formatValue(weeklyAverage)}${unit}`, position: 'insideTopRight', fill: '#0ea5e9', fontSize: 12, fontWeight: 600 }}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* 2. CALENDAR VIEW */}
      <div className="bg-white p-5 rounded-2xl shadow-sm border border-stone-100">
        <div className="flex items-center justify-between mb-6">
          <button onClick={prevMonth} className="p-2 hover:bg-stone-100 rounded-full text-stone-500">
            <ChevronLeft size={20} />
          </button>
          <h2 className="text-lg font-bold text-stone-800">
            {currentMonthDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
          </h2>
          <button onClick={nextMonth} className="p-2 hover:bg-stone-100 rounded-full text-stone-500">
            <ChevronRight size={20} />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-2 mb-2">
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
             <div key={i} className="text-center text-xs font-semibold text-stone-300">
               {d}
             </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-2">
           {calendarData.map((cell: any) => {
             if (cell.type === 'empty') {
               return <div key={cell.key} className="aspect-square" />;
             }
             return (
               <button
                 key={cell.key}
                 onClick={() => setSelectedDay(cell.dateStr)}
                 className={`aspect-square rounded-xl flex flex-col items-center justify-center relative transition-transform active:scale-95 ${cell.statusColor}`}
               >
                 <span className="text-xs">{cell.day}</span>
                 {cell.hasEntries && (
                    <span className="text-[9px] mt-0.5 opacity-80">{formatValue(cell.total)}</span>
                 )}
               </button>
             );
           })}
        </div>
        
        <div className="flex justify-center gap-4 mt-4 text-[10px] text-stone-400 font-medium">
           <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-emerald-400"></div>Safe</div>
           <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-amber-400"></div>Near</div>
           <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-rose-400"></div>Over</div>
        </div>
      </div>

      {/* 3. DAY DETAIL MODAL */}
      {selectedDay && (
        <div className="fixed inset-0 z-[50] bg-stone-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center animate-in fade-in duration-200 p-4">
           <div className="bg-white w-full max-h-[80vh] sm:max-w-md rounded-2xl shadow-xl overflow-hidden flex flex-col animate-in slide-in-from-bottom-10">
              <div className="p-4 border-b border-stone-100 flex justify-between items-center bg-stone-50/50">
                 <div>
                    <h3 className="font-bold text-stone-800 text-lg">
                      {new Date(selectedDay + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
                    </h3>
                    <p className="text-xs text-stone-500 font-medium mt-0.5">
                       Total Intake: <span className={`${selectedDayTotal > activeLimit ? 'text-rose-600' : 'text-emerald-600'}`}>
                         {formatValue(selectedDayTotal)} {unit}
                       </span>
                    </p>
                 </div>
                 <button onClick={() => setSelectedDay(null)} className="p-2 hover:bg-stone-100 rounded-full text-stone-400">
                    <X size={20} />
                 </button>
              </div>

              <div className="overflow-y-auto p-4 flex-1">
                 {selectedDayEntries.length > 0 ? (
                    <FoodList 
                      entries={selectedDayEntries} 
                      mode={mode}
                      onDelete={(id) => {
                         onDelete(id);
                      }}
                      onEdit={(entry) => {
                         onEdit(entry);
                      }}
                    />
                 ) : (
                    <div className="text-center py-10 text-stone-400">
                       <Utensils className="mx-auto mb-2 opacity-20" size={40} />
                       <p>No food recorded for this day.</p>
                    </div>
                 )}
              </div>
           </div>
        </div>
      )}
    </div>
  );
};

export default HistoryView;