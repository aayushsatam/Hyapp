import React, { useEffect, useState } from 'react';
import { Mic, MicOff, PhoneOff, Video, VideoOff } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { Avatar } from './Avatar';

export const CallModal: React.FC = () => {
  const { activeCall, toggleCallMute, toggleCallCamera, endCall } = useApp();
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    if (!activeCall || activeCall.status !== 'connected') {
      setElapsedSec(0);
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - activeCall.startedAt) / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeCall]);

  if (!activeCall) return null;

  const mins = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const secs = String(elapsedSec % 60).padStart(2, '0');

  return (
    <div
      className="cf-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-[#140F24]/70 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${activeCall.type === 'video' ? 'Video' : 'Voice'} call with ${activeCall.name}`}
    >
      <div className="cf-scale-pop w-full max-w-sm rounded-[32px] bg-[#241E35]/88 backdrop-blur-2xl border border-white/15 p-8 text-center text-white shadow-2xl">
        <div className="flex justify-center mb-6">
          <div className="relative flex items-center justify-center">
            <span
              className="cf-call-ring absolute inset-0 rounded-[28px] border-2 border-[#67E8F9]/70 pointer-events-none"
              aria-hidden="true"
            />
            <span
              className="cf-call-ring-delay absolute inset-0 rounded-[28px] border-2 border-[#67E8F9]/50 pointer-events-none"
              aria-hidden="true"
            />
            <div className="relative z-10">
              <Avatar
                name={activeCall.name}
                style={activeCall.avatarStyle}
                color={activeCall.avatarColor}
                src={activeCall.avatarUrl}
                size={104}
                rounded="3xl"
                hoverZoom
              />
            </div>
          </div>
        </div>
        <h3 className="font-display text-xl font-bold">{activeCall.name}</h3>
        <p className="text-sm text-[#CFC7E6] mt-1 font-mono-num">
          {activeCall.status === 'calling'
            ? `Calling (${activeCall.type === 'video' ? 'Video' : 'Audio'})...`
            : `Connected · ${mins}:${secs}`}
        </p>

        <div className="flex items-center justify-center gap-4 mt-8">
          <button
            type="button"
            onClick={toggleCallMute}
            className={`cf-press w-12 h-12 rounded-full flex items-center justify-center transition-colors ${
              activeCall.isMuted
                ? 'bg-white text-[#0B2A32]'
                : 'bg-white/15 text-white hover:bg-white/25'
            }`}
            aria-label={activeCall.isMuted ? 'Unmute microphone' : 'Mute microphone'}
          >
            {activeCall.isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>

          {activeCall.type === 'video' && (
            <button
              type="button"
              onClick={toggleCallCamera}
              className={`cf-press w-12 h-12 rounded-full flex items-center justify-center transition-colors ${
                activeCall.isCameraOff
                  ? 'bg-white text-[#0B2A32]'
                  : 'bg-white/15 text-white hover:bg-white/25'
              }`}
              aria-label={activeCall.isCameraOff ? 'Turn camera on' : 'Turn camera off'}
            >
              {activeCall.isCameraOff ? (
                <VideoOff className="w-5 h-5" />
              ) : (
                <Video className="w-5 h-5" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={endCall}
            className="cf-press w-12 h-12 rounded-full bg-[var(--cf-error)] text-white flex items-center justify-center hover:opacity-90 shadow-lg"
            aria-label="End call"
          >
            <PhoneOff className="w-5 h-5" />
          </button>
        </div>
        <p className="text-[11px] text-[#A99EC7] mt-6">
          Simulated call preview · Media servers connect during backend integration
        </p>
      </div>
    </div>
  );
};
