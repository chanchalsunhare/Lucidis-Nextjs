import { useEffect, useRef, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { api, Contact, Conversation, Message } from '../lib/api';

type SocketEventHandler<T> = (data: T) => void;

interface SocketEvents {
  new_message: Message;
  conversation_created: Conversation;
  conversation_updated: Conversation;
  contact_created: Contact;
  contact_updated: Contact;
  contact_deleted: { id: string };
}

export function useSocket() {
  const socketRef = useRef<Socket | null>(null);
  const listenersRef = useRef<Map<string, Set<SocketEventHandler<any>>>>(new Map());

  useEffect(() => {
    const token = api.getToken();
    if (!token) return;

    const socket = io(window.location.origin, {
      path: '/socket.io',
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    socket.on('connect', () => {
      console.log('Socket connected');
    });

    socket.on('disconnect', () => {
      console.log('Socket disconnected');
    });

    socket.on('connect_error', (error) => {
      console.error('Socket connection error:', error.message);
    });

    socketRef.current = socket;

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  const on = useCallback(<K extends keyof SocketEvents>(
    event: K,
    handler: SocketEventHandler<SocketEvents[K]>
  ) => {
    const socket = socketRef.current;
    if (!socket) return () => {};

    if (!listenersRef.current.has(event)) {
      listenersRef.current.set(event, new Set());
      
      socket.on(event as string, (data: SocketEvents[K]) => {
        const handlers = listenersRef.current.get(event);
        handlers?.forEach(h => h(data));
      });
    }

    listenersRef.current.get(event)!.add(handler);

    return () => {
      listenersRef.current.get(event)?.delete(handler);
    };
  }, []);

  const emit = useCallback((event: string, data?: unknown) => {
    socketRef.current?.emit(event, data);
  }, []);

  return { on, emit, socket: socketRef.current };
}
