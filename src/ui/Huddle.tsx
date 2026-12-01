import { useEffect, useRef, useState } from "react";
import { initials } from "../text";
import type { NetEvent, RtcPayload, User } from "../types";
import {
  IconClose,
  IconLeave,
  IconMic,
  IconMicOff,
  IconScreen,
  IconVideo,
  IconVideoOff,
} from "./icons";

type Props = {
  me: User;
  channelId: string;
  channelLabel: string;
  peers: User[];
  send: (payload: unknown) => void;
  onEvent: (fn: (event: NetEvent) => void) => () => void;
  onLeave: () => void;
};

const ICE_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
  { urls: "stun:stun2.l.google.com:19302" },
  { urls: "stun:stun.cloudflare.com:3478" },
];

export function Huddle({ me, channelId, channelLabel, peers, send, onEvent, onLeave }: Props) {
  const localRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef(new Map<string, RTCPeerConnection>());
  const makingOffer = useRef(new Set<string>());
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [mic, setMic] = useState(true);
  const [cam, setCam] = useState(true);
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState("");
  const [mediaReady, setMediaReady] = useState(false);
  const [status, setStatus] = useState("Conectando…");

  useEffect(() => {
    let gone = false;
    navigator.mediaDevices.getUserMedia({ audio: true, video: true }).then((stream) => {
      if (gone) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      if (localRef.current) localRef.current.srcObject = stream;
      setMediaReady(true);
      setStatus(peers.length ? "En reunión" : "Esperando participantes");
    }).catch(() => {
      navigator.mediaDevices.getUserMedia({ audio: true, video: false }).then((stream) => {
        if (gone) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (localRef.current) localRef.current.srcObject = stream;
        setCam(false);
        setMediaReady(true);
        setStatus("Solo audio");
      }).catch(() => setError("No hay acceso a cámara ni micrófono. Revisa los permisos de Windows."));
    });
    return () => {
      gone = true;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      peersRef.current.forEach((pc) => pc.close());
      peersRef.current.clear();
      send({ type: "rtc", to: "*", data: { kind: "bye" } });
    };
  }, []);

  useEffect(() => {
    if (localRef.current && streamRef.current) localRef.current.srcObject = streamRef.current;
  }, [mediaReady, cam, peers.length]);

  const ensure = (remoteId: string) => {
    const existing = peersRef.current.get(remoteId);
    if (existing) return existing;
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    streamRef.current?.getTracks().forEach((track) => pc.addTrack(track, streamRef.current as MediaStream));
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        send({ type: "rtc", to: remoteId, data: { kind: "candidate", candidate: event.candidate.toJSON() } satisfies RtcPayload });
      }
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed") {
        try { pc.restartIce(); } catch { /* ignore */ }
      }
      if (pc.connectionState === "connected") setStatus("En reunión");
    };
    pc.ontrack = (event) => {
      setRemoteStreams((curr) => ({ ...curr, [remoteId]: event.streams[0] || new MediaStream([event.track]) }));
    };
    peersRef.current.set(remoteId, pc);
    return pc;
  };

  useEffect(() => {
    const ids = new Set(peers.map((peer) => peer.id));
    for (const [id, pc] of peersRef.current) {
      if (!ids.has(id)) {
        pc.close();
        peersRef.current.delete(id);
        setRemoteStreams((curr) => {
          const next = { ...curr };
          delete next[id];
          return next;
        });
      }
    }
    for (const peer of peers) {
      if (me.id < peer.id && !peersRef.current.has(peer.id) && streamRef.current) {
        const pc = ensure(peer.id);
        if (makingOffer.current.has(peer.id)) continue;
        makingOffer.current.add(peer.id);
        void pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true }).then(async (offer) => {
          await pc.setLocalDescription(offer);
          send({ type: "rtc", to: peer.id, data: { kind: "offer", sdp: offer.sdp || "" } });
        }).finally(() => makingOffer.current.delete(peer.id));
      }
    }
    setStatus(peers.length ? `En reunión · ${peers.length + 1}` : "Esperando participantes");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [peers.map((peer) => peer.id).join("|"), me.id, mediaReady]);

  useEffect(() => {
    return onEvent(async (event) => {
      if (event.type !== "rtc") return;
      if (event.data.kind === "bye") {
        const pc = peersRef.current.get(event.from);
        pc?.close();
        peersRef.current.delete(event.from);
        setRemoteStreams((curr) => {
          const next = { ...curr };
          delete next[event.from];
          return next;
        });
        return;
      }
      if (event.to !== me.id) return;
      const pc = ensure(event.from);
      try {
        if (event.data.kind === "offer") {
          await pc.setRemoteDescription({ type: "offer", sdp: event.data.sdp });
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          send({ type: "rtc", to: event.from, data: { kind: "answer", sdp: answer.sdp || "" } });
        } else if (event.data.kind === "answer") {
          if (pc.signalingState !== "stable") await pc.setRemoteDescription({ type: "answer", sdp: event.data.sdp });
        } else if (event.data.kind === "candidate" && event.data.candidate) {
          await pc.addIceCandidate(event.data.candidate);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Error de conexión WebRTC");
      }
    });
  }, [me.id, onEvent, send]);

  const toggleTrack = (kind: "audio" | "video", enabled: boolean) => {
    streamRef.current?.getTracks().filter((track) => track.kind === kind).forEach((track) => {
      track.enabled = enabled;
    });
  };

  const share = async () => {
    try {
      if (sharing) {
        const camTrack = (await navigator.mediaDevices.getUserMedia({ video: true })).getVideoTracks()[0];
        replaceVideo(camTrack);
        setSharing(false);
        setCam(true);
        return;
      }
      const display = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const track = display.getVideoTracks()[0];
      replaceVideo(track);
      setSharing(true);
      setCam(true);
      track.onended = () => {
        setSharing(false);
        void navigator.mediaDevices.getUserMedia({ video: true }).then((stream) => {
          const next = stream.getVideoTracks()[0];
          if (next) replaceVideo(next);
        }).catch(() => setCam(false));
      };
    } catch {
      setError("No se pudo compartir la pantalla.");
    }
  };

  const replaceVideo = (track: MediaStreamTrack) => {
    const stream = streamRef.current;
    if (!stream) return;
    stream.getVideoTracks().forEach((old) => {
      stream.removeTrack(old);
      old.stop();
    });
    stream.addTrack(track);
    peersRef.current.forEach((pc) => {
      const sender = pc.getSenders().find((item) => item.track?.kind === "video");
      if (sender) void sender.replaceTrack(track);
      else pc.addTrack(track, stream);
    });
    if (localRef.current) localRef.current.srcObject = stream;
  };

  const leave = () => {
    send({ type: "huddle.leave", channelId });
    peers.forEach((peer) => send({ type: "rtc", to: peer.id, data: { kind: "bye" } }));
    peersRef.current.forEach((pc) => pc.close());
    streamRef.current?.getTracks().forEach((track) => track.stop());
    onLeave();
  };

  const alone = peers.length === 0;
  const people = peers.length + 1;
  const showLocalVideo = cam && mediaReady;

  return (
    <section className="huddle-layer" aria-label="Reunión">
      <header className="huddle-top">
        <div className="huddle-top-text">
          <div className="huddle-title">
            <span className="huddle-live" aria-hidden />
            Reunión
          </div>
          <div className="huddle-channel" title={channelLabel}>{channelLabel}</div>
          <div className="huddle-status">{status} · {people} {people === 1 ? "persona" : "personas"}</div>
        </div>
        <button type="button" className="huddle-x" onClick={leave} aria-label="Cerrar reunión" title="Cerrar">
          <IconClose size={16} />
        </button>
      </header>

      {error && <p className="huddle-error">{error}</p>}

      <div className={alone ? "huddle-stage alone" : "huddle-stage"}>
        {alone ? (
          <div className="huddle-waiting">
            <div className="huddle-self">
              <video ref={localRef} className={showLocalVideo ? "huddle-video" : "huddle-video is-hidden"} autoPlay muted playsInline />
              {!showLocalVideo && <div className="huddle-avatar" style={{ background: me.color }}>{initials(me.name)}</div>}
              <span className="huddle-name-tag">{me.name} (tú){sharing ? " · pantalla" : ""}</span>
            </div>
            <div className="huddle-wait-copy">
              <strong>Esperando a que alguien se una</strong>
              <p>Cualquier persona de este canal puede entrar pulsando <b>Reunión</b>.</p>
            </div>
          </div>
        ) : (
          <div className={`huddle-grid count-${Math.min(peers.length + 1, 4)}`}>
            <div className="huddle-tile">
              <video ref={localRef} className={showLocalVideo ? "huddle-video" : "huddle-video is-hidden"} autoPlay muted playsInline />
              {!showLocalVideo && <div className="huddle-avatar large" style={{ background: me.color }}>{initials(me.name)}</div>}
              <span className="huddle-name-tag">{me.name} (tú){sharing ? " · pantalla" : ""}</span>
            </div>
            {peers.map((peer) => (
              <RemoteTile key={peer.id} user={peer} stream={remoteStreams[peer.id]} />
            ))}
          </div>
        )}
      </div>

      <div className="huddle-controls" role="toolbar" aria-label="Controles de reunión">
        <button
          type="button"
          className={mic ? "huddle-ctrl" : "huddle-ctrl off"}
          title={mic ? "Silenciar micrófono" : "Activar micrófono"}
          onClick={() => { setMic((v) => { toggleTrack("audio", !v); return !v; }); }}
        >
          {mic ? <IconMic size={18} /> : <IconMicOff size={18} />}
          <span>{mic ? "Mic" : "Mute"}</span>
        </button>
        <button
          type="button"
          className={cam ? "huddle-ctrl" : "huddle-ctrl off"}
          title={cam ? "Apagar cámara" : "Encender cámara"}
          onClick={() => { setCam((v) => { toggleTrack("video", !v); return !v; }); }}
        >
          {cam ? <IconVideo size={18} /> : <IconVideoOff size={18} />}
          <span>{cam ? "Cámara" : "Off"}</span>
        </button>
        <button
          type="button"
          className={sharing ? "huddle-ctrl on" : "huddle-ctrl"}
          title={sharing ? "Dejar de compartir" : "Compartir pantalla"}
          onClick={() => void share()}
        >
          <IconScreen size={18} />
          <span>{sharing ? "Stop" : "Pantalla"}</span>
        </button>
        <button type="button" className="huddle-ctrl leave" title="Salir de la reunión" onClick={leave}>
          <IconLeave size={18} />
          <span>Salir</span>
        </button>
      </div>
    </section>
  );
}

function RemoteTile({ user, stream }: { user: User; stream?: MediaStream }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current && stream) ref.current.srcObject = stream;
  }, [stream]);
  return (
    <div className="huddle-tile">
      {stream ? (
        <video ref={ref} className="huddle-video" autoPlay playsInline />
      ) : (
        <div className="huddle-avatar large" style={{ background: user.color }}>{initials(user.name)}</div>
      )}
      <span className="huddle-name-tag">{user.name}</span>
    </div>
  );
}

