import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { useCall } from '../../context/CallContext';
import { useAuth } from '../../context/AuthContext';

export default function CallWindow() {
  const { activeCall, endCall } = useCall();
  const { user } = useAuth();
  const containerRef = useRef(null);
  const apiRef = useRef(null);

  useEffect(() => {
    if (!activeCall) return;

    const load = () => new Promise((resolve, reject) => {
      if (window.JitsiMeetExternalAPI) return resolve();
      const script = document.createElement('script');
      script.src = 'https://meet.jit.si/external_api.js';
      script.onload = resolve;
      script.onerror = reject;
      document.body.appendChild(script);
    });

    let disposed = false;
    load().then(() => {
      if (disposed || !containerRef.current) return;
      apiRef.current = new window.JitsiMeetExternalAPI('meet.jit.si', {
        roomName: activeCall.roomName,
        parentNode: containerRef.current,
        width: '100%',
        height: '100%',
        userInfo: { displayName: user.full_name },
        configOverwrite: {
          startWithAudioMuted: false,
          startWithVideoMuted: activeCall.callType === 'audio',
          prejoinPageEnabled: false,
        },
        interfaceConfigOverwrite: {
          TOOLBAR_BUTTONS: [
            'microphone', 'camera', 'desktop', 'raisehand', 'chat',
            'participants-pane', 'tileview', 'hangup', 'fullscreen', 'select-background',
          ],
        },
      });

      apiRef.current.addEventListener('readyToClose', () => endCall());
      apiRef.current.addEventListener('videoConferenceLeft', () => endCall());
    });

    return () => {
      disposed = true;
      apiRef.current?.dispose();
      apiRef.current = null;
    };
  }, [activeCall?.roomName]);

  if (!activeCall) return null;

  return (
    <div className="fixed inset-0 z-[190] bg-black flex flex-col">
      <div className="h-12 flex items-center justify-between px-4 bg-surface-darkAlt shrink-0">
        <p className="text-white text-sm font-medium">{activeCall.peerName}</p>
        <button onClick={endCall} className="btn-ghost !p-2 text-white"><X size={18} /></button>
      </div>
      <div ref={containerRef} className="flex-1" />
    </div>
  );
}