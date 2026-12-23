// Código compartido por la carta (index.html) y el creador (crear.html)

const MODOS = {
  karaoke: { nombre: "Karaoke", detalle: "Los versos suben y se ilumina el que suena" },
  teclado: { nombre: "Teclado", detalle: "Se escribe letra por letra, con cursor" },
  palabras: { nombre: "Palabra por palabra", detalle: "Cada palabra aparece en grande" },
  mano: { nombre: "A mano", detalle: "Los versos se van escribiendo en un papel" },
};

// ---------- Tema: cada opción es independiente; los estilos solo las rellenan todas ----------

// La primera opción de cada lista es la que se usa si el enlace no dice nada
const OPCIONES = {
  a: {
    nombre: "Cómo se abre",
    valores: { sobre: "Sobre", ambos: "Sobre y cuenta regresiva", cuenta: "Cuenta regresiva", boton: "Sin efecto" },
    detalles: { sobre: "Se toca, se abre y sale la carta", ambos: "Se abre la carta y empieza a contar",
      cuenta: "Números grandes antes de la canción", boton: "Solo un botón de reproducir" },
  },
  n: { nombre: "Segundos de la cuenta", valores: { 5: "5", 3: "3", 10: "10" } },
  v: { nombre: "Video de YouTube", valores: { si: "Se ve", no: "Oculto, solo se escucha" } },
  s: { nombre: "Tu mensaje", valores: { lado: "Junto a la letra", final: "Al terminar la canción", no: "No mostrarlo" } },
  f: { nombre: "Tipografía", valores: { clasica: "Clásica", divertida: "Divertida", moderna: "Moderna", mano: "Manuscrita", maquina: "Máquina de escribir" } },
  z: { nombre: "Tamaño de la letra", valores: { normal: "Normal", grande: "Grande", enorme: "Enorme" } },
  g: { nombre: "Adornos", valores: { flores: "Flores", confeti: "Confeti", globos: "Globos", estrellas: "Estrellas", nada: "Ninguno" } },
};
const COLORES = {
  b: { nombre: "Fondo", valor: "#6d0c2c" },
  x: { nombre: "Letra", valor: "#ffffff" },
  c: { nombre: "Acento", valor: "#e8203f" },
};
const ESTILOS = {
  pareja: { nombre: "Para tu pareja", detalle: "Sobre, flores y tu carta", o: "karaoke", t: {} },
  amigos: { nombre: "Para amigos", detalle: "Cuenta regresiva y solo la letra", o: "palabras",
    t: { a: "cuenta", v: "no", s: "final", f: "divertida", z: "grande", g: "confeti", b: "#1438c8", c: "#ffd21f" } },
  cumple: { nombre: "Cumpleaños", detalle: "Globos y cuenta de 10", o: "karaoke",
    t: { a: "cuenta", n: "10", v: "no", s: "final", f: "divertida", g: "globos", b: "#06595c", c: "#ff8fb3" } },
  noche: { nombre: "Noche tranquila", detalle: "Estrellas y letra a mano", o: "mano",
    t: { a: "boton", v: "no", s: "final", f: "mano", z: "grande", g: "estrellas", b: "#0d1a3a", c: "#ffe08a" } },
  minimo: { nombre: "Solo la letra", detalle: "Blanco y negro, sin adornos", o: "teclado",
    t: { a: "cuenta", n: "3", v: "no", s: "no", f: "moderna", g: "nada", b: "#ffffff", x: "#141414", c: "#141414" } },
};
const FUENTES = {
  clasica: '"Gloock", Georgia, serif', divertida: '"Lilita One", "Arial Rounded MT Bold", sans-serif',
  moderna: '"Figtree", system-ui, sans-serif', mano: '"Caveat", "Bradley Hand", cursive',
  maquina: '"Courier Prime", "Courier New", monospace',
};
const TAMANOS = { normal: 1, grande: 1.3, enorme: 1.65 };

/** Completa un tema y descarta lo que no sea válido (el enlace lo puede editar cualquiera). */
function completarTema(t) {
  const tema = { u: String(t?.u ?? "").trim().slice(0, 80) };
  for (const [k, o] of Object.entries(OPCIONES))
    tema[k] = Object.hasOwn(o.valores, t?.[k]) ? String(t[k]) : k === "n" ? "5" : Object.keys(o.valores)[0];
  for (const [k, c] of Object.entries(COLORES)) tema[k] = /^#[0-9a-f]{6}$/i.test(t?.[k]) ? t[k] : c.valor;
  return tema;
}

function luz(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contraste(a, b) {
  const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

function aplicarTema(el, t) {
  const v = {
    "--fondo": t.b, "--letra": t.x, "--acento": t.c, "--titulo": FUENTES[t.f], "--z": TAMANOS[t.z],
    "--sobre": contraste(t.c, "#ffffff") >= 3 ? "#ffffff" : "#1a1014", // texto encima del acento
  };
  for (const [k, x] of Object.entries(v)) el.style.setProperty(k, x);
}

// ---------- Velocidad al escribir ----------

const LENTO = 0.2, RAPIDO = 3; // 1 = normal; 0 = repartir el verso en todo su tiempo
const velocidadValida = (v) => v === 0 || (Number.isFinite(v) && v >= LENTO && v <= RAPIDO);

/** Segundos que tarda en escribirse un verso de `n` trozos que dura `hueco` en la canción. */
function duracionVerso(n, hueco, modo, velocidad) {
  const natural = n * (modo === "palabras" ? 0.38 : 0.075);
  // Nunca pasa de `hueco`: el verso siempre queda completo antes del siguiente
  if (velocidad === 0) return Math.min(hueco * 0.95, natural * 8) || 0.01;
  return Math.min(hueco * (velocidad < 1 ? 0.95 : 0.75), natural / velocidad) || 0.01;
}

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
  // Solo viaja lo que cambia respecto al tema por defecto, para que el enlace sea corto
  const base = completarTema({});
  const t = Object.fromEntries(Object.entries(completarTema(carta.t)).filter(([k, v]) => v !== base[k]));
  const bytes = new TextEncoder().encode(JSON.stringify({
    l: carta.l, o: carta.o, t,
    y: carta.y || undefined, d: carta.d || undefined,
    p: carta.p || undefined, e: carta.e || undefined, m: carta.m || undefined,
    r: carta.r === 1 ? undefined : carta.r,
    k: Object.keys(carta.k ?? {}).length ? carta.k : undefined,
  }));
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
    // iPhone y Mac no reconocen como enlace más de 300 letras seguidas: se parten con puntos
    .replace(/.{60}(?=.)/g, "$&.");
}

/** Devuelve la carta o null si el enlace está vacío o roto. */
function decodificar(texto) {
  try {
    const s = atob(texto.replace(/\./g, "").replace(/-/g, "+").replace(/_/g, "/"));
    const c = JSON.parse(new TextDecoder().decode(Uint8Array.from(s, (x) => x.charCodeAt(0))));
    if (!Number.isInteger(c.l)) return null;
    return {
      l: c.l,
      y: /^[\w-]{11}$/.test(c.y) ? c.y : "",
      d: Number.isFinite(c.d) ? c.d : 0,
      o: Object.hasOwn(MODOS, c.o) ? c.o : "karaoke",
      t: completarTema(c.t),
      r: velocidadValida(c.r) ? c.r : 1,
      k: Object.fromEntries(Object.entries(c.k ?? {}).filter(([i, v]) => /^\d{1,3}$/.test(i) && velocidadValida(v))),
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

// ---------- Reproductores: ambos tienen los mismos métodos ----------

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
    let ultimo = -1, visto = 0, listo = true;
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
          pausar: () => p.pauseVideo(),
          ir: (s) => { listo = true; p.setVolume(100); p.seekTo(Math.max(0, s), true); p.playVideo(); },
          // Arranca en silencio dentro del toque: así el navegador deja sonar después de la cuenta
          preparar: () => { listo = false; p.setVolume(0); p.playVideo(); },
          sonando: () => [YT.PlayerState.PLAYING, YT.PlayerState.BUFFERING].includes(p.getPlayerState()),
          terminado: () => p.getPlayerState() === YT.PlayerState.ENDED,
          cerrar: () => p.destroy(),
        }),
        onStateChange: (e) => { if (!listo && e.data === YT.PlayerState.PLAYING) p.pauseVideo(); },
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
    pausar() { if (base !== null) { parado = (performance.now() - base) / 1000; base = null; } },
    ir(s) { base = performance.now() - Math.max(0, s) * 1000; },
    preparar() {},
    sonando: () => base !== null,
    terminado: () => false,
    cerrar() { base = null; },
  };
}

// ---------- Pantalla de letras ----------

/**
 * Dibuja la letra en `caja`. Cada cuadro se calcula solo a partir del tiempo de la música,
 * así pausar, adelantar o cambiar el desfase nunca descuadra la animación.
 */
function crearLetras(caja, lineas, { modo = "karaoke", desfase = 0, velocidad = 1, versos = {}, alCambiar, alElegir } = {}) {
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

  /** Reduce un verso largo hasta que quepa entero en la caja. */
  function encoger(fila) {
    fila.style.fontSize = "";
    const alto = caja.clientHeight * (modo === "teclado" ? 0.42 : 0.92);
    let px = parseFloat(getComputedStyle(fila).fontSize);
    while (px > 16 && (fila.offsetHeight > alto || fila.scrollWidth > fila.clientWidth + 1))
      fila.style.fontSize = (px *= 0.9) + "px";
  }

  function pintar(ahora) {
    let i = -1;
    while (i + 1 < lineas.length && lineas[i + 1].t + desfase <= ahora) i++;
    if (i !== actual) {
      caja.classList.toggle("espera", i < 0);
      filas.forEach((f, n) => {
        f.classList.toggle("actual", n === i);
        f.classList.toggle("pasada", n < i);
        f.classList.toggle("previa", n === i - 1);
        trozos[n].forEach((s) => s.classList.remove("cursor"));
        if (n !== i) trozos[n].forEach((s) => s.classList.toggle("ya", n < i));
      });
      const fila = filas[Math.max(i, 0)];
      if ((modo === "palabras" || modo === "teclado") && i >= 0) encoger(fila);
      if ((modo === "karaoke" || modo === "mano") && fila) {
        const suave = !matchMedia("(prefers-reduced-motion: reduce)").matches;
        caja.scrollTo({
          top: fila.offsetTop - caja.clientHeight / 2 + fila.offsetHeight / 2,
          behavior: suave && actual !== -2 ? "smooth" : "auto",
        });
      }
      actual = i;
      alCambiar?.(i);
    }
    if (i < 0 || !trozos[i].length) return;
    // Termina de escribir antes de que llegue el verso siguiente
    const hueco = (lineas[i + 1]?.t ?? lineas[i].t + 5) - lineas[i].t;
    const dura = duracionVerso(trozos[i].length, hueco, modo, versos[i] ?? velocidad);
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
    velocidades(general, porVerso) { velocidad = general; versos = porVerso; },
    get desfase() { return desfase; },
    set desfase(d) { desfase = Math.round(d * 100) / 100; },
    cerrar() { cancelAnimationFrame(cuadro); caja.replaceChildren(); },
  };
}
