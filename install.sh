#!/bin/sh
# Instala el comando `lyric` para el usuario actual, sin sudo (Linux, macOS y WSL).
#   Desde una copia del repositorio:  ./install.sh
#   Directo desde GitHub:             curl -fsSL https://raw.githubusercontent.com/JansenDev/lyric/main/install.sh | sh
set -e

REPO="https://github.com/JansenDev/lyric"
DESTINO="${XDG_DATA_HOME:-$HOME/.local/share}/lyric"
BIN="$HOME/.local/bin"

# Código a instalar: la carpeta del script si es una copia de lyric; si no, el zip de GitHub
ORIGEN="$(cd "$(dirname "$0")" 2>/dev/null && pwd)"
grep -qs '^name = "lyric"' "$ORIGEN/pyproject.toml" || ORIGEN="$REPO/archive/refs/heads/main.zip"

# Crea el entorno con el Python indicado e instala pygame ya compilado
preparar() {
    "$1" -c 'import sys; sys.exit(sys.version_info < (3, 8))' 2>/dev/null || return 1
    "$1" -m venv --clear "$DESTINO" >/dev/null 2>&1 || return 1
    "$DESTINO/bin/pip" install --quiet --disable-pip-version-check \
        --only-binary pygame pygame >/dev/null 2>&1
}

command -v python3 >/dev/null || { echo "Falta python3." >&2; exit 1; }

# pygame tarda en publicar versiones compiladas para los Python más nuevos:
# se usa el primer Python del equipo que tenga una
echo "Buscando un Python compatible con pygame ..."
PYTHON=""
for py in python3 python3.14 python3.13 python3.12 python3.11 python3.10 python3.9 python3.8 /usr/bin/python3; do
    command -v "$py" >/dev/null || continue
    if preparar "$py"; then PYTHON="$py"; break; fi
done

if [ -z "$PYTHON" ]; then
    echo "Ningún Python tiene pygame ya compilado; se intentará compilar con python3 ..."
    python3 -m venv --clear "$DESTINO" || {
        echo "No se pudo crear el entorno virtual. En Ubuntu/Debian: sudo apt install python3-venv" >&2
        exit 1
    }
fi

echo "Instalando lyric en $DESTINO con $("$DESTINO/bin/python" --version) ..."
"$DESTINO/bin/pip" install --quiet --disable-pip-version-check "$ORIGEN" || {
    echo "No se pudo instalar. Si falló pygame, instala Python 3.13 o anterior y repite." >&2
    exit 1
}

mkdir -p "$BIN"
ln -sf "$DESTINO/bin/lyric" "$BIN/lyric"
echo "Listo: $BIN/lyric"

case ":$PATH:" in
    *":$BIN:"*) echo "Prueba:  lyric --help" ;;
    *)
        echo "Añade esta línea a tu ~/.bashrc o ~/.zshrc y abre una consola nueva:"
        echo "  export PATH=\"\$HOME/.local/bin:\$PATH\""
        ;;
esac
