import { useEffect, useRef } from 'react';
import { Phone, PhoneOff, Video } from 'lucide-react';
import { useCall } from '../../context/CallContext';
import { playNotificationSound } from '../../utils/sound';

export default function IncomingCallModal() {
  const { incomingCall, acceptCall, declineCall } = useCall();
  const stopRef = useRef(false);

  useEffect(() => {
    if (!incomingCall) return;
    stopRef.current = false;
    const ring = async () => {
      while (!stopRef.current) {
        playNotificationSound();
        await new Promise((r) => setTimeout(r, 1800));
      }
    };
    ring();
    return () => { stopRef.current = true; };
  }, [incomingCall]);

  if (!incomingCall) return null;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fadeIn">
      <div className="card p-8 w-full max-w-sm text-center animate-popIn">
        <div className="h-20 w-20 rounded-full bg-royal-600/10 text-royal-600 dark:text-royal-300 flex items-center justify-center text-2xl font-bold mx-auto mb-4 animate-pulse">
          {incomingCall.from.name?.[0]?.toUpperCase()}
        </div>
        <p className="font-display font-bold text-lg text-slate-800 dark:text-white">{incomingCall.from.name}</p>
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
          Incoming {incomingCall.callType === 'audio' ? 'voice' : 'video'} call…
        </p>
        <div className="flex justify-center gap-4">
          <button onClick={declineCall} className="h-14 w-14 rounded-full bg-red-500 text-white flex items-center justify-center hover:bg-red-600 transition">
            <PhoneOff size={22} />
          </button>
          <button onClick={acceptCall} className="h-14 w-14 rounded-full bg-emerald-500 text-white flex items-center justify-center hover:bg-emerald-600 transition">
            {incomingCall.callType === 'audio' ? <Phone size={22} /> : <Video size={22} />}
          </button>
        </div>
      </div>
    </div>
  );
}