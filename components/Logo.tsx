import React from 'react';

interface LogoProps {
  className?: string;
  size?: number;
}

const Logo: React.FC<LogoProps> = ({ className = "", size = 100 }) => {
  return (
    <svg 
      width={size} 
      height={size} 
      viewBox="0 0 200 200" 
      fill="none" 
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <defs>
        <linearGradient id="shieldGrad" x1="100" y1="0" x2="100" y2="200" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#dcb38a" />
          <stop offset="50%" stopColor="#b87333" />
          <stop offset="100%" stopColor="#8a4825" />
        </linearGradient>
        <linearGradient id="rimGrad" x1="0" y1="0" x2="200" y2="200" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#f5ebe3" />
          <stop offset="100%" stopColor="#ce9f75" />
        </linearGradient>
        <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="5" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>

      {/* Shield Background */}
      <path 
        d="M100 10 C 40 10 20 40 20 70 C 20 130 50 160 100 190 C 150 160 180 130 180 70 C 180 40 160 10 100 10 Z" 
        fill="url(#shieldGrad)" 
        stroke="url(#rimGrad)" 
        strokeWidth="6"
      />

      {/* Inner Heart */}
      <path 
        d="M100 145 C 100 145 150 115 150 85 C 150 60 130 45 110 45 C 95 45 85 55 85 55 C 85 55 75 45 60 45 C 40 45 20 60 20 85 C 20 115 70 145 100 170" 
        fill="#5c3120" 
        fillOpacity="0.2"
        transform="scale(0.8) translate(25, 20)"
      />

      {/* Center Heart Shape */}
      <path 
        d="M100 145 C 100 145 150 115 150 85 C 150 60 130 45 110 45 C 95 45 85 55 85 55 C 85 55 75 45 60 45 C 40 45 20 60 20 85 C 20 115 70 145 100 170" 
        fill="#713b24"
        stroke="#fbf7f4"
        strokeWidth="3"
        transform="scale(0.6) translate(66, 50)"
      />

      {/* Arrows (Cycling) */}
      <path 
        d="M60 80 A 40 40 0 0 1 140 80" 
        stroke="#f5ebe3" 
        strokeWidth="4" 
        strokeLinecap="round"
        fill="none"
        strokeDasharray="10 5"
        opacity="0.6"
      />
      <path 
        d="M140 120 A 40 40 0 0 1 60 120" 
        stroke="#f5ebe3" 
        strokeWidth="4" 
        strokeLinecap="round"
        fill="none"
        strokeDasharray="10 5"
        opacity="0.6"
      />

      {/* Text Cu */}
      <text 
        x="100" 
        y="110" 
        textAnchor="middle" 
        fontSize="48" 
        fontFamily="sans-serif" 
        fontWeight="900" 
        fill="#fbf7f4"
      >
        Cu
      </text>

      {/* Checkmark accent */}
      <path 
        d="M140 40 L 155 55 L 180 30" 
        stroke="#10b981" 
        strokeWidth="8" 
        strokeLinecap="round" 
        strokeLinejoin="round"
      />
    </svg>
  );
};

export default Logo;