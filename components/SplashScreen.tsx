import React, { useEffect, useState } from 'react';
import Logo from './Logo';

const SplashScreen: React.FC = () => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    setIsVisible(true);
  }, []);

  return (
    <div className="fixed inset-0 z-[100] bg-stone-50 flex flex-col items-center justify-center">
      <div className={`transition-all duration-1000 transform ${isVisible ? 'scale-100 opacity-100 translate-y-0' : 'scale-90 opacity-0 translate-y-10'}`}>
        <div className="relative mb-6 drop-shadow-2xl">
           <Logo size={160} />
        </div>
      </div>
      
      <div className={`transition-all duration-1000 delay-300 transform ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-5'}`}>
        <h1 className="text-4xl font-extrabold text-stone-800 tracking-tight">
          Copper<span className="text-copper-600">Check</span>
        </h1>
        <p className="text-center text-stone-400 text-sm font-medium mt-2 tracking-wide">
          Wilson's Disease Companion
        </p>
      </div>

      <div className="absolute bottom-10">
        <div className="w-8 h-8 border-2 border-copper-200 border-t-copper-600 rounded-full animate-spin"></div>
      </div>
    </div>
  );
};

export default SplashScreen;