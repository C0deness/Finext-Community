import { useEffect, useId, useRef } from "react";

/** Misma config que finext-final-front / login TuCoxe CMS. */
const PARTICLES_CONFIG = {
  particles: {
    number: { value: 80, density: { enable: true, value_area: 800 } },
    color: { value: "#ffffff" },
    shape: {
      type: "circle",
      stroke: { width: 0, color: "#000000" },
      polygon: { nb_sides: 5 },
      image: { src: "img/github.svg", width: 100, height: 100 },
    },
    opacity: {
      value: 0.5,
      random: false,
      anim: { enable: false, speed: 1, opacity_min: 0.1, sync: false },
    },
    size: {
      value: 3,
      random: true,
      anim: { enable: false, speed: 40, size_min: 0.1, sync: false },
    },
    line_linked: {
      enable: true,
      distance: 150,
      color: "#ffffff",
      opacity: 0.4,
      width: 1.3,
    },
    move: {
      enable: true,
      speed: 6,
      direction: "none",
      random: false,
      straight: false,
      out_mode: "out",
      bounce: false,
      attract: { enable: false, rotateX: 600, rotateY: 1200 },
    },
  },
  interactivity: {
    detect_on: "canvas",
    events: {
      onhover: { enable: true, mode: "repulse" },
      onclick: { enable: true, mode: "push" },
      resize: true,
    },
    modes: {
      grab: { distance: 400, line_linked: { opacity: 1 } },
      bubble: { distance: 400, size: 40, duration: 2, opacity: 8, speed: 3 },
      repulse: { distance: 200, duration: 0.4 },
      push: { particles_nb: 4 },
      remove: { particles_nb: 2 },
    },
  },
  retina_detect: true,
};

declare global {
  interface Window {
    particlesJS?: (id: string, config: unknown) => void;
    pJSDom?: unknown[];
  }
}

function particlesSrc() {
  return "./js/particles.min.js";
}

function loadParticlesScript(): Promise<void> {
  if (typeof window.particlesJS === "function") return Promise.resolve();
  const existing = document.querySelector<HTMLScriptElement>('script[data-particles="1"]');
  if (existing) {
    return new Promise((resolve, reject) => {
      if (typeof window.particlesJS === "function") {
        resolve();
        return;
      }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("particles.js")), { once: true });
    });
  }
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = particlesSrc();
    script.async = true;
    script.dataset.particles = "1";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("No se pudo cargar particles.js"));
    document.body.appendChild(script);
  });
}

export function LoginParticles() {
  const reactId = useId().replace(/:/g, "");
  const hostId = `particles-js-${reactId}`;
  const ready = useRef(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        await loadParticlesScript();
        if (cancelled || ready.current) return;
        const host = document.getElementById(hostId);
        if (!host || typeof window.particlesJS !== "function") return;
        host.querySelectorAll("canvas").forEach((canvas) => canvas.remove());
        window.particlesJS(hostId, PARTICLES_CONFIG);
        const canvas = host.querySelector<HTMLCanvasElement>("canvas");
        if (canvas) {
          canvas.style.pointerEvents = "auto";
          canvas.style.display = "block";
        }
        ready.current = true;
      } catch (error) {
        console.error(error);
      }
    })();

    return () => {
      cancelled = true;
      const host = document.getElementById(hostId);
      if (host) host.querySelectorAll("canvas").forEach((canvas) => canvas.remove());
      window.pJSDom = [];
      ready.current = false;
    };
  }, [hostId]);

  return <div id={hostId} className="login-particles" aria-hidden="true" />;
}
