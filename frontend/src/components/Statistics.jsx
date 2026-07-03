import React, { useState, useEffect } from 'react';

export function AnimatedNumber({ value }) {
  const [current, setCurrent] = useState(() => {
    const parsed = parseInt(value, 10);
    return isNaN(parsed) ? 0 : parsed;
  });

  const prevValueRef = React.useRef(current);

  useEffect(() => {
    const end = parseInt(value, 10);
    if (isNaN(end)) {
      setCurrent(value);
      return;
    }
    
    const startVal = prevValueRef.current;
    if (startVal === end) return; // Only animate if value changed

    const duration = 350; // ms
    const range = end - startVal;
    const startTime = performance.now();
    
    let animationFrameId;

    const animate = (currentTime) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      
      // Easing function: easeOutQuad
      const ease = progress * (2 - progress);
      const currentVal = Math.round(startVal + range * ease);
      
      setCurrent(currentVal);
      prevValueRef.current = currentVal;
      
      if (progress < 1) {
        animationFrameId = requestAnimationFrame(animate);
      } else {
        prevValueRef.current = end;
      }
    };
    
    animationFrameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationFrameId);
  }, [value]);

  return <span>{current}</span>;
}

export function StatCard({ label, value, icon: Icon, colorClass = 'text-indigo-400', bgClass = 'bg-indigo-500/10', suffix = '', animate = true }) {
  return (
    <div className="bg-slate-900 border border-slate-800/80 rounded-xl p-5 flex items-center justify-between hover:border-slate-700/80 hover:bg-slate-900/95 transition duration-300 transform hover:-translate-y-0.5 shadow-lg">
      <div>
        <span className="text-xs text-slate-400 font-medium block">{label}</span>
        <span className={`text-2xl md:text-3xl font-extrabold mt-1 block text-slate-200`}>
          {animate ? <AnimatedNumber value={value} /> : value}{suffix}
        </span>
      </div>
      <div className={`h-10 w-10 ${bgClass} ${colorClass} rounded-lg flex items-center justify-center`}>
        {Icon && <Icon className="h-5 w-5" />}
      </div>
    </div>
  );
}
