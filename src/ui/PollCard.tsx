import { useMemo, useState } from "react";
import type { Poll, User } from "../types";
import { IconPoll } from "./icons";

type PollCardProps = {
  poll: Poll;
  me: User;
  users: User[];
  mine: boolean;
  onVote: (optionId: string) => void;
  onClose: () => void;
};

export function PollCard({ poll, me, users, mine, onVote, onClose }: PollCardProps) {
  const total = useMemo(
    () => poll.options.reduce((sum, option) => sum + (option.voterIds?.length || 0), 0),
    [poll.options],
  );
  const myOptionId = poll.options.find((option) => option.voterIds?.includes(me.id))?.id || null;

  return (
    <div className={`poll-card${poll.closed ? " closed" : ""}`}>
      <div className="poll-head">
        <IconPoll size={16} />
        <strong>{poll.question}</strong>
        {poll.closed && <span className="poll-badge">Cerrada</span>}
      </div>
      <div className="poll-options">
        {poll.options.map((option) => {
          const votes = option.voterIds?.length || 0;
          const pct = total > 0 ? Math.round((votes / total) * 100) : 0;
          const selected = myOptionId === option.id;
          const names = poll.anonymous
            ? []
            : (option.voterIds || [])
              .map((id) => users.find((user) => user.id === id)?.name)
              .filter(Boolean) as string[];
          return (
            <button
              key={option.id}
              type="button"
              className={selected ? "poll-option on" : "poll-option"}
              disabled={poll.closed}
              title={names.length ? names.join(", ") : undefined}
              onClick={() => onVote(option.id)}
            >
              <span className="poll-bar" style={{ width: `${pct}%` }} />
              <span className="poll-option-row">
                <span className="poll-option-text">{option.text}</span>
                <span className="poll-option-meta">{votes} · {pct}%</span>
              </span>
            </button>
          );
        })}
      </div>
      <div className="poll-foot">
        <span>{total} {total === 1 ? "voto" : "votos"}{poll.anonymous ? " · anónima" : ""}</span>
        {mine && !poll.closed && (
          <button type="button" className="ghost-btn poll-close-btn" onClick={onClose}>Cerrar encuesta</button>
        )}
      </div>
    </div>
  );
}

type PollModalProps = {
  open: boolean;
  onClose: () => void;
  onCreate: (payload: { question: string; options: string[]; anonymous: boolean }) => void;
};

export function PollModal({ open, onClose, onCreate }: PollModalProps) {
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [anonymous, setAnonymous] = useState(false);

  if (!open) return null;

  const ready = question.trim().length > 0
    && options.map((item) => item.trim()).filter(Boolean).length >= 2;

  const submit = () => {
    if (!ready) return;
    onCreate({
      question: question.trim(),
      options: options.map((item) => item.trim()).filter(Boolean),
      anonymous,
    });
    setQuestion("");
    setOptions(["", ""]);
    setAnonymous(false);
    onClose();
  };

  return (
    <div className="modal-back" onMouseDown={onClose}>
      <div className="modal poll-modal" onMouseDown={(event) => event.stopPropagation()}>
        <header className="poll-modal-head">
          <IconPoll size={18} />
          <div>
            <h2>Crear encuesta</h2>
            <p>Como Simple Poll: pregunta y opciones, nativa en el canal. Sin ventanas externas.</p>
          </div>
        </header>
        <label className="poll-field">
          <span>Pregunta</span>
          <input
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="¿Dónde comemos hoy?"
            maxLength={240}
            autoFocus
          />
        </label>
        <div className="poll-field">
          <span>Opciones</span>
          {options.map((option, index) => (
            <div key={index} className="poll-option-edit">
              <input
                value={option}
                onChange={(event) => {
                  const next = [...options];
                  next[index] = event.target.value;
                  setOptions(next);
                }}
                placeholder={`Opción ${index + 1}`}
                maxLength={120}
              />
              {options.length > 2 && (
                <button
                  type="button"
                  className="ghost-btn"
                  onClick={() => setOptions(options.filter((_, i) => i !== index))}
                >
                  Quitar
                </button>
              )}
            </div>
          ))}
          {options.length < 10 && (
            <button type="button" className="ghost-btn" onClick={() => setOptions([...options, ""])}>
              + Añadir opción
            </button>
          )}
        </div>
        <label className="poll-anon">
          <input type="checkbox" checked={anonymous} onChange={(event) => setAnonymous(event.target.checked)} />
          Votos anónimos
        </label>
        <footer className="poll-modal-actions">
          <button type="button" className="ghost-btn" onClick={onClose}>Cancelar</button>
          <button type="button" className="primary-btn" disabled={!ready} onClick={submit}>Publicar encuesta</button>
        </footer>
        <p className="poll-hint">También puedes usar <code>/poll pregunta | opción A | opción B</code></p>
      </div>
    </div>
  );
}

export function parsePollCommand(text: string): { question: string; options: string[] } | null {
  const match = text.trim().match(/^\/(?:poll|encuesta)\s+(.+)$/i);
  if (!match) return null;
  const parts = match[1].split("|").map((part) => part.trim()).filter(Boolean);
  if (parts.length < 3) return null;
  return {
    question: parts[0].slice(0, 240),
    options: parts.slice(1, 11).map((part) => part.slice(0, 120)),
  };
}
