import { useCallback, useEffect, useRef, useState } from "react";
import type { CommunityState, HuddleMap, NetEvent, Profile } from "./types";

const DEFAULT_LOCAL = "ws://127.0.0.1:47910";
const HUB_KEY = "finext-community-hub-url";

export function getHubUrl() {
  const fromEnv = (import.meta as { env?: { VITE_FINEEXT_HUB_URL?: string } }).env?.VITE_FINEEXT_HUB_URL;
  if (fromEnv && /^wss?:\/\//i.test(fromEnv)) return fromEnv.replace(/\/$/, "");
  try {
    const stored = localStorage.getItem(HUB_KEY);
    if (stored && /^wss?:\/\//i.test(stored)) return stored.replace(/\/$/, "");
  } catch {
    /* ignore */
  }
  return DEFAULT_LOCAL;
}

export function setHubUrl(url: string) {
  const next = String(url || "").trim().replace(/\/$/, "");
  if (!next) {
    localStorage.removeItem(HUB_KEY);
    return getHubUrl();
  }
  if (!/^wss?:\/\//i.test(next)) throw new Error("La URL debe empezar por ws:// o wss://");
  localStorage.setItem(HUB_KEY, next);
  return next;
}

export function useCommunity(profile: Profile | null) {
  const [state, setState] = useState<CommunityState | null>(null);
  const [rooms, setRooms] = useState<HuddleMap>({});
  const [status, setStatus] = useState<"off" | "connecting" | "on">("off");
  const [hubUrl, setHub] = useState(getHubUrl);
  const socketRef = useRef<WebSocket | null>(null);
  const listeners = useRef(new Set<(event: NetEvent) => void>());

  useEffect(() => {
    if (!profile) return;
    let stopped = false;
    let socket: WebSocket | null = null;
    let timer = 0;
    const url = hubUrl || getHubUrl();

    const connect = () => {
      if (stopped) return;
      setStatus("connecting");
      socket = new WebSocket(url);
      socketRef.current = socket;
      socket.onopen = () => {
        setStatus("on");
        socket?.send(JSON.stringify({ type: "hello", user: profile }));
      };
      socket.onmessage = (ev) => {
        const event = JSON.parse(String(ev.data)) as NetEvent;
        if (event.type === "snapshot") setState(event.state);
        if (event.type === "huddles") setRooms(event.rooms);
        if (event.type === "auth.error") {
          localStorage.removeItem("finext-community-profile");
          localStorage.removeItem("finext-community-profile-auth");
          window.location.reload();
        }
        listeners.current.forEach((fn) => fn(event));
      };
      socket.onclose = () => {
        setStatus("connecting");
        if (!stopped) timer = window.setTimeout(connect, 1200);
      };
      socket.onerror = () => {
        /* onclose handles retry */
      };
    };

    connect();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      socket?.close();
    };
  }, [profile, hubUrl]);

  const send = useCallback((payload: unknown) => {
    const socket = socketRef.current;
    if (socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(payload));
  }, []);

  const onEvent = useCallback((fn: (event: NetEvent) => void) => {
    listeners.current.add(fn);
    return () => {
      listeners.current.delete(fn);
    };
  }, []);

  const reconnectHub = useCallback((url?: string) => {
    if (url != null) {
      const next = setHubUrl(url);
      setHub(next);
    } else {
      setHub(getHubUrl());
    }
  }, []);

  return { state, rooms, status, send, onEvent, hubUrl, reconnectHub };
}
