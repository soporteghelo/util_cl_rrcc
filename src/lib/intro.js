/**
 * Entrada "Interferencia": al abrir la web la pantalla parece intervenida.
 *
 * Un lienzo (#intro, ya puesto en index.html para que la app no asome antes)
 * tapa la app con franjas y bloques de senal rota; donde el lienzo se borra se
 * ve la app de verdad, sacudida, hasta que queda quieta. El unico texto
 * es la firma pequena del pie, y dura INTRO_MS. Clic o cualquier tecla la salta.
 *
 * No retrasa nada: la app se monta y precarga sus datos por debajo.
 */

export const INTRO_MS = 1700;

const PASO_MS = 65; // cada cuanto cambia el patron de ruido
const FONDO = "#04070c";
const COLORES = ["#22d3ee", "#ff4d6d", "#c084fc", "#00ff9c", "#123a50", "#0d2636", "#0d2636"];

const acotar = (x) => Math.min(1, Math.max(0, x));
const tramo = (t, a, b) => acotar((t - a) / (b - a));

/** Ruido repetible entre 0 y 1: mismo argumento, mismo valor. */
function azar(a, b = 0, c = 0) {
  let x = (a * 374761393 + b * 668265263 + c * 1274126177) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

/** Fuerza de la interferencia (0 a 1): dos golpes, la entrada y una replica. */
function fuerza(t) {
  return Math.max(
    0.9 * (1 - tramo(t, 120, 420)),
    t >= 420 ? 1 - tramo(t, 900, 1330) : 0,
    t >= 1420 ? 0.45 * (1 - tramo(t, 1450, INTRO_MS - 40)) : 0,
  );
}

function pintar(g, W, H, t) {
  const k = Math.floor(t / PASO_MS);
  const F = fuerza(t);

  g.globalAlpha = 1;
  g.fillStyle = FONDO;
  g.clearRect(0, 0, W, H);

  for (let y = 0, i = 0; y < H; i++) {
    const alto = 6 + azar(i, 30) * 44;
    const entra = 620 + azar(i, 31) * 520; // cuando esta franja deja ver la app
    const e = 1 - Math.pow(1 - tramo(t, entra, entra + 130), 3);
    const asoma = e === 0 && azar(i, k, 7) < F * 0.16; // la app se cuela un instante
    const rota = e === 1 && azar(i, k, 8) < F * 0.3; // y ya puesta, se vuelve a cortar

    if (!asoma && (e < 1 || rota)) {
      const izq = azar(i, 32) > 0.5;
      const w = rota ? W : W * (1 - e);
      const x = izq ? W - w : 0;
      g.fillStyle = FONDO;
      g.fillRect(x, y, w, alto + 0.7);
      if (e > 0 && e < 1) {
        g.fillStyle = COLORES[azar(i, 33) > 0.5 ? 0 : 2];
        g.fillRect(izq ? x : x + w - 3, y, 3, alto);
      }
      // bloques de senal rota dentro de la franja
      const n = Math.floor(azar(i, k, 9) * 7 * F);
      for (let j = 0; j < n; j++) {
        const bw = 12 + Math.pow(azar(i * 13 + j, k, 10), 2) * W * 0.3;
        const bh = 2 + azar(i * 13 + j, k, 11) * alto * 0.45;
        const bx = x + azar(i * 13 + j, k, 12) * w;
        const by = y + azar(i * 13 + j, k, 13) * (alto - bh);
        g.globalAlpha = 0.85;
        g.fillStyle = COLORES[Math.floor(azar(i * 13 + j, k, 14) * COLORES.length)];
        g.fillRect(bx, by, Math.min(bw, x + w - bx), bh);
        g.globalAlpha = 1;
      }
    }
    y += alto;
  }

  if (F > 0.05) {
    g.fillStyle = `rgba(0, 0, 0, ${0.3 * F})`;
    for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1.5);
  }
}

/** Sacude la app y separa los colores de sus letras (text-shadow se hereda). */
function sacudir(app, t) {
  const F = fuerza(t);
  if (F < 0.02) return calmar(app);
  const k = Math.floor(t / PASO_MS);
  const x = (azar(k, 1) - 0.5) * F * 64;
  const y = (azar(k, 2) - 0.5) * F * 22;
  const s = 2 + F * 7;
  app.style.transform = `translate(${x}px, ${y}px) skewX(${(azar(k, 3) - 0.5) * F * 8}deg)`;
  app.style.textShadow = `${s}px 0 rgba(255, 45, 90, .8), ${-s}px 0 rgba(0, 190, 255, .8)`;
}

function calmar(app) {
  app.style.transform = "";
  app.style.textShadow = "";
}

export function montarIntro() {
  const lienzo = document.getElementById("intro");
  if (!lienzo) return;
  const app = document.querySelector(".wrap");
  const g = lienzo.getContext("2d");

  // En una pestana abierta en segundo plano, o si el sistema pide menos
  // movimiento, se entra directo a la app.
  if (!g || !app || document.hidden || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    lienzo.remove();
    return;
  }

  const firma = document.createElement("span");
  firma.className = "intro-firma";
  firma.textContent = "*bby";
  firma.setAttribute("aria-hidden", "true");
  lienzo.after(firma);

  let cuadro = 0;
  let inicio = 0;

  const terminar = () => {
    cancelAnimationFrame(cuadro);
    clearTimeout(tope);
    removeEventListener("keydown", terminar, true);
    calmar(app);
    firma.remove();
    lienzo.remove();
  };
  // Si el navegador deja de dar cuadros, la app no se queda tapada.
  const tope = setTimeout(terminar, INTRO_MS + 1500);

  const paso = (ahora) => {
    inicio ||= ahora;
    const t = ahora - inicio;
    if (t >= INTRO_MS) return terminar();
    try {
      const W = innerWidth;
      const H = innerHeight;
      if (lienzo.width !== W || lienzo.height !== H) {
        lienzo.width = W;
        lienzo.height = H;
      }
      pintar(g, W, H, t);
      sacudir(app, t);
    } catch {
      return terminar();
    }
    cuadro = requestAnimationFrame(paso);
  };

  lienzo.addEventListener("pointerdown", terminar);
  addEventListener("keydown", terminar, true);
  cuadro = requestAnimationFrame(paso);
}
