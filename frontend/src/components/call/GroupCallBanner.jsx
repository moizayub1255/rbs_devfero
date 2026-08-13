import { PhoneCall, X } from 'lucide-react';
import { useCall } from '../../context/CallContext';

export default function GroupCallBanner() {
  const { groupCallBanner, joinGroupCall, setGroupCallBanner } = useCall();
  if (!groupCallBanner) return null;

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[150] card px-4 py-3 flex items-center gap-3 animate-popIn shadow-glow">
      <div className="h-9 w-9 rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center animate-pulse">
        <PhoneCall size={16} />
      </div>
      <div className="text-sm">
        <p className="font-semibold text-slate-800 dark:text-slate-100">{groupCallBanner.from?.name} started a call</p>
        <p className="text-xs text-slate-400">Tap to join</p>
      </div>
      <button onClick={() => joinGroupCall(groupCallBanner)} className="btn-primary !px-3 !py-1.5 text-xs">Join</button>
      <button onClick={() => setGroupCallBanner(null)} className="btn-ghost !p-1.5"><X size={14} /></button>
    </div>
  );
}