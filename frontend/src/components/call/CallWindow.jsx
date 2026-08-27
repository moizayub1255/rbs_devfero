import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useCall } from '../../context/CallContext';
import { useAuth } from '../../context/AuthContext';
import { callApi } from '../../services/endpoints';

export default function CallWindow() {
  const { activeCall, endCall } = useCall();
  const { user } = useAuth();
  const containerRef = useRef(null);
  const apiRef = useRef(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!activeCall) return;
    setError(null);

    const loadScript = () => new Promise((resolve, reject) => {
      if (window.JitsiMeetExternalAPI) return resolve();
      const script = document.createElement('script');
      script.src = 'https://8x8.vc/external_api.js';
      script.onload = resolve;
      script.onerror = reject;
      document.body.appendChild(script);
    });

    let disposed = false;

    (async () => {
      try {
        const [{ data }] = await Promise.all([
          callApi.token(activeCall.roomName),
          loadScript(),
        ]);

        if (disposed || !containerRef.current) return;

        apiRef.current = new window.JitsiMeetExternalAPI('8x8.vc', {
          roomName: `${data.appId}/${activeCall.roomName}`,
          jwt: data.token,
          parentNode: containerRef.current,
          width: '100%',
          height: '100%',
          userInfo: { displayName: user.full_name, email: user.email },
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
      } catch (err) {
        console.error('Failed to start call:', err);
        setError(err.response?.data?.message || 'Could not start the call. Please try again.');
      }
    })();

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
      {error ? (
        <div className="flex-1 flex items-center justify-center text-white text-sm px-6 text-center">{error}</div>
      ) : (
        <div ref={containerRef} className="flex-1" />
      )}
    </div>
  );
}