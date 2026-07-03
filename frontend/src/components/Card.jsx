import React from 'react';

export default function Card({ children, className = '', hoverEffect = true, onClick }) {
  const hoverClass = hoverEffect 
    ? 'hover:border-slate-700/80 hover:bg-slate-900/95 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-indigo-950/10 cursor-pointer' 
    : '';

  return (
    <div
      onClick={onClick}
      className={`bg-slate-900 border border-slate-800/85 rounded-xl p-5 transition-all duration-200 transform shadow-md flex flex-col justify-between ${hoverClass} ${className}`}
    >
      {children}
    </div>
  );
}
