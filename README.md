# lyric

Letras sincronizadas en la consola, estilo Spotify. Lee archivos [LRC](https://es.wikipedia.org/wiki/LRC_(formato_de_archivo)),
los descarga de [LRCLIB](https://lrclib.net) y puede reproducir la canción a la vez.

```
♫ lyric — Canción de ejemplo

    Esta es una letra de ejemplo
  ▶ para probar lyric en tu consola
    cada línea sale justo a su tiempo
```

## Instalación

Necesitas **Python 3.8 o superior**. Copia y pega en tu consola:

**Linux, macOS y WSL**

```sh
curl -fsSL https://raw.githubusercontent.com/JansenDev/lyric/main/install.sh | sh
```

**Windows (PowerShell)**

```powershell
irm https://raw.githubusercontent.com/JansenDev/lyric/main/install.ps1 | iex
```

Después abre una consola nueva y prueba `lyric --help`.

Guía completa (requisitos, instalación desde el código, actualizar, desinstalar y problemas frecuentes):
**[INSTALL.md](INSTALL.md)**

## Uso

```sh
lyric ejemplo.lrc                              # modo karaoke
lyric ejemplo.lrc --modo simple                # una línea detrás de otra
lyric cancion.lrc --audio cancion.mp3          # reproduce la música a la vez (mp3, ogg, wav)
lyric --buscar "Artista" "Canción"             # descarga la letra de LRCLIB
lyric --buscar "Artista" "Canción" --guardar cancion.lrc
lyric cancion.lrc --inicio 30                  # empieza en el segundo 30
lyric cancion.lrc --desfase 0.3                # la letra sale 0,3 s más tarde
```

Si la letra no va a la par de la música, mientras suena:

| Tecla | Acción |
|-------|--------|
| `Espacio` | Púlsala justo cuando empiece a cantar una línea: la letra se sincroniza ahí |
| `←` / `→` | Adelanta / retrasa la letra 0,1 s |
| `Ctrl+C` | Salir |

Al terminar te indica el `--desfase` que puedes usar la próxima vez.

## Dedicatorias con canción (web)

**https://jansendev.github.io/lyric/crear.html**

Busca una canción, le pones un video de YouTube y un mensaje, y genera un enlace para enviar. Trae estilos
listos (pareja, amigos, cumpleaños, noche, solo la letra) y todo se puede cambiar por separado: sobre, cuenta
regresiva, las dos o ninguna; video visible u oculto; mensaje al lado, al final o sin él; modo de la letra (karaoke,
teclado, palabra por palabra, a mano) y su velocidad, general o por verso; colores, tipografía, tamaño y adornos.

Está en `docs/` y GitHub Pages la publica con cada push a `main`. Para probarla en local:

```sh
python3 -m http.server 8123 -d docs    # y abre http://localhost:8123/crear.html
```
