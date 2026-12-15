import type { Channel, CommunityState, User } from "../types";
import { initials } from "../text";
import { IconLeave, IconMic, IconMicOff } from "./icons";

type Props = {
  state: CommunityState;
  channel: Channel;
  me: User;
  spaceName: string;
  participantIds: string[];
  connected: boolean;
  micOn: boolean;
  onLeave: () => void;
  onJoin: () => void;
  onToggleMic?: () => void;
};

function tileTone(color: string) {
  // Fondo del tile a partir del color de usuario (estilo Discord).
  return color || "#2f3136";
}

export function VoiceChannelView(props: Props) {
  const label = props.channel.displayName || props.channel.name;
  const people = props.participantIds
    .map((id) => props.state.users.find((user) => user.id === id))
    .filter((user): user is User => Boolean(user));

  const countClass = people.length <= 1
    ? "one"
    : people.length === 2
      ? "two"
      : people.length === 3
        ? "three"
        : people.length === 4
          ? "four"
          : "many";

  return (
    <section className="voice-stage" aria-label={`Canal de voz ${label}`}>
      <header className="voice-stage-top">
        <div className="voice-stage-heading">
          <IconMic size={16} />
          <div>
            <h2>{label}</h2>
            <p>{props.channel.topic || "Canal de voz"} · {props.spaceName}</p>
          </div>
        </div>
        {!props.connected && (
          <button type="button" className="primary-btn voice-stage-join" onClick={props.onJoin}>
            <IconMic size={14} /> Unirme
          </button>
        )}
      </header>

      <div className={`voice-stage-grid ${countClass}`}>
        {people.length === 0 && (
          <div className="voice-stage-empty">
            <strong>Sala vacía</strong>
            <p>Al entrar te conectas al audio. Quien se una después aparece aquí.</p>
            {!props.connected && (
              <button type="button" className="primary-btn" onClick={props.onJoin}>
                <IconMic size={14} /> Entrar al canal
              </button>
            )}
          </div>
        )}
        {people.map((user) => {
          const isMe = user.id === props.me.id;
          const muted = isMe && props.connected && !props.micOn;
          return (
            <article
              key={user.id}
              className={`voice-tile${isMe ? " me" : ""}${muted ? " muted" : ""}`}
              style={{ ["--voice-tile" as string]: tileTone(user.color) }}
            >
              <div className="voice-tile-bg" />
              <div className="voice-tile-avatar" style={{ background: user.color }} aria-hidden>
                {initials(user.name)}
              </div>
              <div className="voice-tile-meta">
                {muted ? (
                  <span className="voice-tile-mute" title="Silenciado" aria-label="Silenciado">
                    <IconMicOff size={12} />
                  </span>
                ) : null}
                <strong>{user.name}{isMe ? " (tú)" : ""}</strong>
              </div>
            </article>
          );
        })}
      </div>

      {props.connected && (
        <footer className="voice-conn-bar" aria-label="Estado de voz">
          <div className="voice-conn-copy">
            <strong>Voz conectada</strong>
            <span>{label} / {props.spaceName}</span>
          </div>
          <div className="voice-conn-actions">
            <button
              type="button"
              className={props.micOn ? "voice-conn-btn" : "voice-conn-btn off"}
              title={props.micOn ? "Silenciar" : "Activar micrófono"}
              onClick={props.onToggleMic}
            >
              {props.micOn ? <IconMic size={16} /> : <IconMicOff size={16} />}
            </button>
            <button
              type="button"
              className="voice-conn-btn leave"
              title="Desconectar"
              onClick={props.onLeave}
            >
              <IconLeave size={16} />
            </button>
          </div>
        </footer>
      )}
    </section>
  );
}
