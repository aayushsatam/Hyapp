import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { useApp } from '../../store/AppContext';

/** Shown only if secure messaging cannot start (for example the server is unreachable). */
export const KeySetupGate: React.FC = () => {
  const { auth, secure } = useApp();
  if (!auth.isAuthenticated || auth.user?.isAdmin || secure.keyState !== 'error') return null;

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-[#04323B]/55 backdrop-blur-md">
      <div className="w-full max-w-sm rounded-[24px] bg-white p-6 shadow-[0_30px_70px_-20px_rgba(5,60,72,.55)] cf-fade-in">
        <span className="w-12 h-12 rounded-[16px] bg-gradient-to-br from-[#07869C] to-[#18C8E0] text-white flex items-center justify-center">
          <ShieldCheck className="w-6 h-6" />
        </span>
        <h2 className="font-display text-xl font-extrabold text-[var(--cf-text)] mt-4">Secure messaging unavailable</h2>
        <p className="text-sm text-[var(--cf-text-muted)] mt-2">{secure.keyError || 'Could not reach the server.'}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="w-full mt-5 py-2.5 rounded-full bg-gradient-to-r from-[#07869C] to-[#0AA3BE] text-white text-sm font-bold"
        >
          Try again
        </button>
      </div>
    </div>
  );
};
