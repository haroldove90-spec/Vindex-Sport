import React, { useEffect, useState } from 'react';
import { VINDEX_LOGO_FALLBACK, VINDEX_LOGO_URL } from '../data/seedData';

const SPLASH_SESSION_KEY = 'vindex_splash_shown';

export const SplashScreen: React.FC = () => {
  const [visible, setVisible] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(SPLASH_SESSION_KEY) !== 'true';
    } catch {
      return true;
    }
  });
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (!visible) return;
    try {
      sessionStorage.setItem(SPLASH_SESSION_KEY, 'true');
    } catch {
      // Ignore sessionStorage errors
    }

    const fadeTimer = window.setTimeout(() => setFading(true), 1150);
    const hideTimer = window.setTimeout(() => setVisible(false), 1500);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      onClick={() => setVisible(false)}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-white transition-opacity duration-300 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      aria-label="Pantalla de bienvenida Vindex Sport"
    >
      <img
        src={VINDEX_LOGO_URL}
        onError={(e) => {
          e.currentTarget.src = VINDEX_LOGO_FALLBACK;
        }}
        referrerPolicy="no-referrer"
        alt="Vindex Sport"
        className="w-44 sm:w-56 h-auto object-contain select-none"
      />
      <div className="mt-8 w-28 h-0.5 bg-neutral-200 overflow-hidden rounded-full">
        <div className="h-full bg-[#282829] w-full origin-left animate-[pulse_1.1s_ease-in-out_infinite]" />
      </div>
    </div>
  );
};
