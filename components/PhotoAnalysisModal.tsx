import React, { useState, useEffect, useRef } from 'react';
import { Camera, Send, X, Loader2, Image as ImageIcon, CheckCircle, Plus, Trash2, Edit3 } from 'lucide-react';
import { analyzeImageAndChat, ChatMessage, VisionResponse } from '../services/geminiService';
import { FoodEntry } from '../types';

interface PhotoAnalysisModalProps {
  onClose: () => void;
  onSave: (entry: Partial<FoodEntry>) => void;
}

const PhotoAnalysisModal: React.FC<PhotoAnalysisModalProps> = ({ onClose, onSave }) => {
  const [images, setImages] = useState<string[]>([]); // Array of data URLs
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [contextText, setContextText] = useState(''); // Input for initial staging details
  const [viewState, setViewState] = useState<'staging' | 'chat'>('staging');
  const [isProcessing, setIsProcessing] = useState(false);
  const [finalResult, setFinalResult] = useState<any | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom of chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = reader.result as string;
        setImages(prev => [...prev, base64]);
      };
      reader.readAsDataURL(file);
    }
    // Reset value so we can select same file again if needed
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeImage = (index: number) => {
    setImages(prev => prev.filter((_, i) => i !== index));
  };

  const startAnalysis = async () => {
    if (images.length === 0) return;
    
    setViewState('chat');
    setIsProcessing(true);
    
    const rawImages = images.map(img => img.split(',')[1]);
    
    // If user added context text, include it as the first message in history
    let initialHistory: ChatMessage[] = [];
    if (contextText.trim()) {
      const contextMsg: ChatMessage = { role: 'user', text: contextText };
      initialHistory = [contextMsg];
      setMessages([contextMsg]); // Show it in the UI immediately
    }
    
    // Initial call
    const result = await analyzeImageAndChat(rawImages, initialHistory);
    handleAiResponse(result);
  };

  const handleSendMessage = async () => {
    if (!inputText.trim() || images.length === 0) return;

    const newUserMsg: ChatMessage = { role: 'user', text: inputText };
    setMessages(prev => [...prev, newUserMsg]);
    setInputText('');
    setIsProcessing(true);

    const rawImages = images.map(img => img.split(',')[1]);
    // Include the new message in history for the API call
    const updatedHistory = [...messages, newUserMsg];
    
    const result = await analyzeImageAndChat(rawImages, updatedHistory);
    handleAiResponse(result);
  };

  const handleAiResponse = (result: VisionResponse) => {
    setIsProcessing(false);
    if (result.type === 'question') {
      setMessages(prev => [...prev, { role: 'model', text: result.text }]);
    } else {
      setFinalResult(result.data);
      setMessages(prev => [...prev, { role: 'model', text: `I've logged: ${result.data.foodName} (${result.data.copperAmount}mg, ${result.data.calories}kcal). ${result.data.reasoning}` }]);
    }
  };

  const handleConfirm = () => {
    if (finalResult) {
      onSave({
        foodName: finalResult.foodName,
        copperAmount: finalResult.copperAmount,
        calories: finalResult.calories,
        confidence: finalResult.confidence,
        reasoning: finalResult.reasoning,
        originalInput: "Analyzed from Image"
      });
      onClose();
    }
  };

  // Render: Staging View (Empty or List of Images)
  if (viewState === 'staging') {
    return (
      <div className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-4 animate-in fade-in duration-200">
        <input 
          type="file" 
          accept="image/*" 
          capture="environment"
          ref={fileInputRef}
          onChange={handleImageSelect}
          className="hidden"
        />

        <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-xl animate-in slide-in-from-bottom-10 flex flex-col max-h-[90vh]">
           <div className="flex justify-between items-start mb-4">
             <div>
                <h2 className="text-xl font-bold text-stone-800 flex items-center gap-2">
                  <Camera className="text-copper-600" />
                  Food Scanner
                </h2>
                <p className="text-sm text-stone-500 mt-1">Take photos of your food. Multiple angles help!</p>
             </div>
             <button onClick={onClose} className="p-2 bg-stone-100 rounded-full text-stone-400">
                <X size={20} />
             </button>
           </div>

           {/* Image Grid */}
           <div className="flex-1 overflow-y-auto min-h-[150px] mb-4 scrollbar-hide">
              {images.length === 0 ? (
                <div 
                  onClick={() => fileInputRef.current?.click()}
                  className="h-48 border-2 border-dashed border-stone-200 rounded-xl flex flex-col items-center justify-center text-stone-400 cursor-pointer hover:border-copper-300 hover:text-copper-600 transition-colors bg-stone-50"
                >
                   <Camera size={32} className="mb-2" />
                   <span className="font-medium">Tap to take photo</span>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {images.map((img, idx) => (
                    <div key={idx} className="relative aspect-square rounded-xl overflow-hidden border border-stone-200 shadow-sm group">
                       <img src={img} alt={`Angle ${idx + 1}`} className="w-full h-full object-cover" />
                       <button 
                         onClick={() => removeImage(idx)}
                         className="absolute top-2 right-2 p-1.5 bg-black/50 text-white rounded-full hover:bg-rose-500 transition-colors backdrop-blur-sm"
                       >
                         <Trash2 size={16} />
                       </button>
                    </div>
                  ))}
                  <button 
                    onClick={() => fileInputRef.current?.click()}
                    className="aspect-square rounded-xl border-2 border-dashed border-stone-200 flex flex-col items-center justify-center text-stone-400 hover:border-copper-300 hover:text-copper-600 transition-colors bg-stone-50"
                  >
                    <Plus size={24} />
                    <span className="text-xs font-bold uppercase mt-1">Add Angle</span>
                  </button>
                </div>
              )}
           </div>

           {/* Context Input (Shown if images exist) */}
           {images.length > 0 && (
             <div className="mb-4 animate-in fade-in slide-in-from-bottom-2">
                <label className="text-xs font-semibold text-stone-400 uppercase tracking-wide mb-2 block flex items-center gap-1">
                   <Edit3 size={12} /> Add Details (Optional)
                </label>
                <textarea
                  value={contextText}
                  onChange={(e) => setContextText(e.target.value)}
                  placeholder="e.g. 'I ate half', 'Cooked with olive oil', 'Large portion'..."
                  className="w-full bg-stone-50 border border-stone-200 rounded-xl p-3 text-stone-800 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-copper-200 resize-none h-20 text-sm"
                />
             </div>
           )}

           {/* Actions */}
           <div className="space-y-3">
             <button 
               onClick={startAnalysis}
               disabled={images.length === 0}
               className="w-full py-3.5 bg-stone-800 text-white rounded-xl font-bold shadow-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-stone-700 transition-colors flex items-center justify-center gap-2"
             >
               {images.length > 0 ? (
                 <>
                    Start Analysis
                    <span className="bg-white/20 text-xs px-2 py-0.5 rounded-full">{images.length}</span>
                 </>
               ) : 'Take a Photo First'}
             </button>
           </div>
        </div>
      </div>
    );
  }

  // Render: Chat View
  return (
    <div className="fixed inset-0 z-50 bg-stone-50 flex flex-col animate-in slide-in-from-right duration-300">
      
      {/* Header */}
      <div className="bg-white px-4 py-3 border-b border-stone-100 flex justify-between items-center sticky top-0 z-10 pt-safe-top">
        <h2 className="font-bold text-stone-800 flex items-center gap-2">
          <ImageIcon size={18} className="text-copper-500" />
          Analyzing ({images.length} photos)
        </h2>
        <button onClick={onClose} className="p-2 bg-stone-100 rounded-full text-stone-500">
          <X size={20} />
        </button>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto p-4 pb-32">
        
        {/* Horizontal Scroll Gallery */}
        <div className="flex gap-3 overflow-x-auto pb-4 scrollbar-hide mb-2 snap-x">
           {images.map((img, idx) => (
             <div key={idx} className="shrink-0 w-48 h-32 rounded-xl overflow-hidden shadow-sm border border-stone-200 bg-stone-900 snap-center relative">
               <img src={img} alt={`Angle ${idx + 1}`} className="w-full h-full object-cover opacity-90" />
               <span className="absolute bottom-2 right-2 bg-black/60 text-white text-[10px] px-2 py-1 rounded-full backdrop-blur-sm">
                 #{idx + 1}
               </span>
             </div>
           ))}
        </div>

        {/* Final Result Overlay (if ready) */}
        {finalResult && (
           <div className="mb-6 bg-emerald-50 border border-emerald-100 p-4 rounded-xl flex items-center gap-4 animate-in fade-in">
              <div className="p-3 bg-emerald-100 rounded-full text-emerald-600">
                 <CheckCircle size={24} />
              </div>
              <div className="flex-1">
                <p className="font-bold text-lg text-emerald-900">{finalResult.foodName}</p>
                <div className="flex gap-4 mt-1">
                   <div>
                     <span className="text-[10px] uppercase font-bold text-emerald-600 block">Copper</span>
                     <p className="text-emerald-800 font-medium">{finalResult.copperAmount.toFixed(2)} mg</p>
                   </div>
                   <div>
                     <span className="text-[10px] uppercase font-bold text-emerald-600 block">Calories</span>
                     <p className="text-emerald-800 font-medium">{finalResult.calories} kcal</p>
                   </div>
                </div>
              </div>
           </div>
        )}

        {/* Chat Area */}
        <div className="space-y-4">
          {messages.map((msg, idx) => (
            <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div 
                className={`max-w-[85%] p-3.5 rounded-2xl text-sm leading-relaxed ${
                  msg.role === 'user' 
                    ? 'bg-copper-500 text-white rounded-tr-none' 
                    : 'bg-white text-stone-700 border border-stone-200 rounded-tl-none shadow-sm'
                }`}
              >
                {msg.text}
              </div>
            </div>
          ))}
          
          {/* Loading Indicator */}
          {isProcessing && (
            <div className="flex justify-start">
               <div className="bg-white px-4 py-3 rounded-2xl rounded-tl-none border border-stone-100 shadow-sm flex items-center gap-2 text-xs text-stone-400 font-medium">
                 <Loader2 className="animate-spin text-copper-500" size={14} />
                 Analyzing photos...
               </div>
            </div>
          )}
          
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Bottom Controls */}
      <div className="bg-white border-t border-stone-100 p-4 sticky bottom-0 pb-safe-bottom">
        {finalResult ? (
          <button 
            onClick={handleConfirm}
            className="w-full py-4 bg-emerald-500 text-white rounded-xl font-bold text-lg shadow-lg hover:bg-emerald-600 transition-colors flex items-center justify-center gap-2"
          >
            <CheckCircle size={20} />
            Confirm & Log Entry
          </button>
        ) : (
          <div className="flex gap-2">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Reply to AI..."
              className="flex-1 bg-stone-100 border-none rounded-xl px-4 text-stone-800 focus:ring-2 focus:ring-copper-200 outline-none"
              onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
              disabled={isProcessing}
            />
            <button 
              onClick={handleSendMessage}
              disabled={!inputText.trim() || isProcessing}
              className="p-3 bg-stone-800 text-white rounded-xl disabled:opacity-50 transition-transform active:scale-95"
            >
              <Send size={20} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default PhotoAnalysisModal;