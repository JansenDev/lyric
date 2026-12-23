// Código compartido por la carta (index.html) y el creador (crear.html)

const MODOS = {
  karaoke: { nombre: "Karaoke", detalle: "Los versos suben y se ilumina el que suena" },
  teclado: { nombre: "Teclado", detalle: "Se escribe letra por letra, con cursor" },
  palabras: { nombre: "Palabra por palabra", detalle: "Cada palabra aparece en grande" },
  mano: { nombre: "A mano", detalle: "Los versos se van escribiendo en un papel" },
};

// ---------- Letras ----------

/** Convierte un LRC en [{t, texto}] ordenado por tiempo (igual que letras_sync.py). */
function leerLrc(lrc) {
  const lineas = [];
  let offset = 0;
  for (const cruda of lrc.split(/\r?\n/)) {
    const meta = cruda.trim().match(/^\[([a-z#]+):(.*)\]$/i);
    if (meta) {
      if (meta[1].toLowerCase() === "offset") offset = (parseInt(meta[2], 10) || 0) / 1000;
      continue;
    }
    const marca = /\[(\d+):(\d+(?:\.\d+)?)\]/g;
    const texto = cruda.replace(marca, "").trim();
    for (const m of cruda.matchAll(marca)) lineas.push({ t: +m[1] * 60 + +m[2], texto });
  }
  return lineas
    .sort((a, b) => a.t - b.t)
    .map((l) => ({ t: Math.max(0, l.t - offset), texto: l.texto }));
}

async function pedirLrclib(ruta) {
  const r = await fetch("https://lrclib.net/api/" + ruta, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error("LRCLIB respondió " + r.status);
  return r.json();
}

const limpiar = (s) => String(s ?? "").trim();
const minutos = (s) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");

// ---------- Enlace: la carta entera viaja en el #, que no se envía al servidor ----------

function codificar(carta) {
  const bytes = new TextEncoder().encode(JSON.stringify(carta));
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Devuelve la carta o null si el enlace está vacío o roto. */
function decodificar(texto) {
  try {
    const s = atob(texto.replace(/-/g, "+").replace(/_/g, "/"));
    const c = JSON.parse(new TextDecoder().decode(Uint8Array.from(s, (x) => x.charCodeAt(0))));
    if (!Number.isInteger(c.l)) return null;
    return {
      l: c.l,
      y: /^[\w-]{11}$/.test(c.y) ? c.y : "",
      d: Number.isFinite(c.d) ? c.d : 0,
      o: Object.hasOwn(MODOS, c.o) ? c.o : "karaoke",
      p: limpiar(c.p), e: limpiar(c.e), m: limpiar(c.m),
    };
  } catch {
    return null;
  }
}

/** Saca el id de un enlace de YouTube (watch, youtu.be, shorts, embed, music). */
function idYoutube(texto) {
  texto = texto.trim();
  if (/^[\w-]{11}$/.test(texto)) return texto;
  try {
    const u = new URL(/^https?:/i.test(texto) ? texto : "https://" + texto);
    const sitio = u.hostname.replace(/^(www|m|music)\./, "");
    let id = "";
    if (sitio === "youtu.be") id = u.pathname.split("/")[1];
    else if (sitio === "youtube.com")
      id = u.searchParams.get("v") || (u.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/) || [])[1];
    return /^[\w-]{11}$/.test(id || "") ? id : "";
  } catch {
    return "";
  }
}

// ---------- Reproductores: ambos tienen tiempo(), tocar(), ir(s) y cerrar() ----------

let apiYoutube;
function cargarYoutube() {
  return (apiYoutube ??= new Promise((bien, mal) => {
    window.onYouTubeIframeAPIReady = () => bien(window.YT);
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.onerror = () => { apiYoutube = null; s.remove(); mal(new Error("No se pudo cargar YouTube")); };
    document.head.append(s);
  }));
}

async function reproductorYoutube(caja, id, alFallar) {
  const YT = await cargarYoutube();
  const hueco = document.createElement("div");
  caja.replaceChildren(hueco);
  return new Promise((bien) => {
    let ultimo = -1, visto = 0;
    const p = new YT.Player(hueco, {
      videoId: id, width: "100%", height: "100%",
      playerVars: { playsinline: 1, rel: 0 },
      events: {
        onReady: () => bien({
          // YouTube actualiza su reloj a saltos: entre uno y otro se completa con el del navegador
          tiempo() {
            const t = p.getCurrentTime() || 0, ahora = performance.now();
            if (t !== ultimo) { ultimo = t; visto = ahora; }
            const sonando = p.getPlayerState() === YT.PlayerState.PLAYING;
            return sonando ? t + Math.min((ahora - visto) / 1000, 0.5) : t;
          },
          tocar: () => p.playVideo(),
          ir: (s) => { p.seekTo(Math.max(0, s), true); p.playVideo(); },
          cerrar: () => p.destroy(),
        }),
        onError: (e) => alFallar?.(
          e.data === 101 || e.data === 150
            ? "Este video no permite verse fuera de YouTube."
            : "YouTube no pudo reproducir este video."),
      },
    });
  });
}

/** Sin video: la letra avanza con un cronómetro. */
function reproductorReloj() {
  let base = null, parado = 0;
  return {
    tiempo: () => (base === null ? parado : (performance.now() - base) / 1000),
    tocar() { base ??= performance.now() - parado * 1000; },
    ir(s) { base = performance.now() - Math.max(0, s) * 1000; },
    cerrar() { base = null; },
  };
}

// ---------- Pantalla de letras ----------

/**
 * Dibuja la letra en `caja`. Cada cuadro se calcula solo a partir del tiempo de la música,
 * así pausar, adelantar o cambiar el desfase nunca descuadra la animación.
 */
function crearLetras(caja, lineas, { modo = "karaoke", desfase = 0, alElegir } = {}) {
  let reproductor = null, actual = -2, cuadro = 0;
  let filas = [], trozos = [];

  function construir() {
    caja.className = "letras " + modo;
    actual = -2;
    filas = lineas.map((l, i) => {
      const fila = document.createElement("p");
      const texto = l.texto || "♪";
      // Se parte en palabras (y en letras si hace falta) sin cortar palabras al final del renglón
      texto.split(/\s+/).forEach((palabra, n) => {
        if (n) fila.append(" ");
        const w = document.createElement("span");
        w.className = "palabra";
        if (modo === "teclado" || modo === "mano")
          for (const letra of palabra) {
            const s = document.createElement("span");
            s.textContent = letra;
            w.append(s);
          }
        else w.textContent = palabra;
        fila.append(w);
      });
      if (alElegir) fila.onclick = () => alElegir(l);
      return fila;
    });
    trozos = filas.map((f) =>
      modo === "karaoke" ? [] : [...f.querySelectorAll(modo === "palabras" ? ".palabra" : ".palabra > span")]);
    caja.replaceChildren(...filas);
    caja.scrollTop = 0;
  }

  function pintar(ahora) {
    let i = -1;
    while (i + 1 < lineas.length && lineas[i + 1].t + desfase <= ahora) i++;
    if (i !== actual) {
      filas.forEach((f, n) => {
        f.classList.toggle("actual", n === i);
        f.classList.toggle("pasada", n < i);
        f.classList.toggle("previa", n === i - 1);
        trozos[n].forEach((s) => s.classList.remove("cursor"));
        if (n !== i) trozos[n].forEach((s) => s.classList.toggle("ya", n < i));
      });
      const fila = filas[Math.max(i, 0)];
      if ((modo === "karaoke" || modo === "mano") && fila) {
        const suave = !matchMedia("(prefers-reduced-motion: reduce)").matches;
        caja.scrollTo({
          top: fila.offsetTop - caja.clientHeight / 2 + fila.offsetHeight / 2,
          behavior: suave && actual !== -2 ? "smooth" : "auto",
        });
      }
      actual = i;
    }
    if (i < 0 || !trozos[i].length) return;
    // Termina de escribir antes de que llegue el verso siguiente
    const hueco = (lineas[i + 1]?.t ?? lineas[i].t + 5) - lineas[i].t;
    const ritmo = modo === "palabras" ? 0.38 : 0.075;
    const dura = Math.min(hueco * 0.75, trozos[i].length * ritmo) || 0.01;
    const listos = Math.min(trozos[i].length,
      1 + Math.floor(((ahora - lineas[i].t - desfase) / dura) * trozos[i].length));
    trozos[i].forEach((s, n) => {
      s.classList.toggle("ya", n < listos);
      s.classList.toggle("cursor", n === listos - 1);
    });
  }

  function bucle() {
    if (reproductor) pintar(reproductor.tiempo());
    cuadro = requestAnimationFrame(bucle);
  }

  construir();
  bucle();
  return {
    conectar(r) { reproductor = r; },
    modo(m) { modo = m; construir(); },
    get desfase() { return desfase; },
    set desfase(d) { desfase = Math.round(d * 100) / 100; },
    cerrar() { cancelAnimationFrame(cuadro); caja.replaceChildren(); },
  };
}
