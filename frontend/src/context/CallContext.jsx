import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useSocket } from './SocketContext';

const CallContext = createContext(null);

export function CallProvider({ children }) {
  const { socket } = useSocket();
  const [incomingCall, setIncomingCall] = useState(null);
  const [activeCall, setActiveCall] = useState(null);
  const [groupCallBanner, setGroupCallBanner] = useState(null);

  useEffect(() => {
    if (!socket) return;

    const onIncoming = (payload) => setIncomingCall(payload);
    const onAccepted = ({ roomName }) =>
      setActiveCall((prev) => (prev?.roomName === roomName ? { ...prev, connected: true } : prev));
    const onDeclined = ({ roomName }) =>
      setActiveCall((prev) => (prev?.roomName === roomName ? null : prev));
    const onEnded = ({ roomName }) =>
      setActiveCall((prev) => (prev?.roomName === roomName ? null : prev));
    const onGroupCallStarted = (payload) => setGroupCallBanner(payload);

    socket.on('call:incoming', onIncoming);
    socket.on('call:accepted', onAccepted);
    socket.on('call:declined', onDeclined);
    socket.on('call:ended', onEnded);
    socket.on('group:call:started', onGroupCallStarted);

    return () => {
      socket.off('call:incoming', onIncoming);
      socket.off('call:accepted', onAccepted);
      socket.off('call:declined', onDeclined);
      socket.off('call:ended', onEnded);
      socket.off('group:call:started', onGroupCallStarted);
    };
  }, [socket]);

  const startDmCall = useCallback((targetUser, callType = 'video') => {
    const roomName = `bp-${crypto.randomUUID()}`;
    socket.emit('call:invite', { targetUserId: targetUser.id, roomName, callType });
    setActiveCall({ roomName, callType, peerName: targetUser.full_name, isGroup: false, connected: false, otherUserId: targetUser.id });
  }, [socket]);

  const acceptCall = useCallback(() => {
    if (!incomingCall) return;
    socket.emit('call:accept', { callerId: incomingCall.from.id, roomName: incomingCall.roomName });
    setActiveCall({ roomName: incomingCall.roomName, callType: incomingCall.callType, peerName: incomingCall.from.name, isGroup: false, connected: true, otherUserId: incomingCall.from.id });
    setIncomingCall(null);
  }, [incomingCall, socket]);

  const declineCall = useCallback(() => {
    if (!incomingCall) return;
    socket.emit('call:decline', { callerId: incomingCall.from.id, roomName: incomingCall.roomName });
    setIncomingCall(null);
  }, [incomingCall, socket]);

  const startGroupCall = useCallback((group, callType = 'video') => {
    const roomName = `bp-group-${group.id}`;
    socket.emit('group:call:start', { groupId: group.id, roomName, callType });
    setActiveCall({ roomName, callType, peerName: group.name, isGroup: true, connected: true });
  }, [socket]);

  const joinGroupCall = useCallback((banner) => {
    setActiveCall({ roomName: banner.roomName, callType: banner.callType, peerName: banner.from?.name ? `${banner.from.name}'s call` : 'Group Call', isGroup: true, connected: true });
    setGroupCallBanner(null);
  }, []);

  const endCall = useCallback(() => {
    if (activeCall && !activeCall.isGroup && activeCall.otherUserId) {
      socket.emit('call:end', { otherUserId: activeCall.otherUserId, roomName: activeCall.roomName });
    }
    setActiveCall(null);
  }, [activeCall, socket]);

  return (
    <CallContext.Provider value={{ incomingCall, activeCall, groupCallBanner, startDmCall, startGroupCall, acceptCall, declineCall, joinGroupCall, endCall, setGroupCallBanner }}>
      {children}
    </CallContext.Provider>
  );
}

export const useCall = () => useContext(CallContext);