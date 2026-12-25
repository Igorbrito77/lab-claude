#!/usr/bin/env bash
# Verificação completa, em container: formatação, lint, tipos, build, testes unitários e e2e.
# As etapas independentes rodam em paralelo. Uso: ./scripts/check.sh [api|web]
set -uo pipefail
cd "$(dirname "$0")/.."

alvo="${1:-tudo}"
case "$alvo" in tudo | api | web) ;; *) echo "Uso: $0 [api|web]" >&2; exit 2 ;; esac

# Falha cedo e com a mensagem do compose, por exemplo quando falta o .env.
docker compose config -q || exit 1

logs=$(mktemp -d)
trap 'rm -rf "$logs"' EXIT
nomes=()
pids=()

etapa() { # etapa <nome> <serviço> <comando>
  docker compose run --rm -T --no-deps "$2" sh -c "[ -d node_modules ] || npm ci; $3" \
    >"$logs/$1" 2>&1 </dev/null &
  nomes+=("$1")
  pids+=($!)
}

# Evita duas etapas instalando dependências na mesma pasta ao mesmo tempo.
for app in api web; do
  [ "$alvo" != tudo ] && [ "$alvo" != "$app" ] && continue
  [ -d "$app/node_modules" ] || docker compose run --rm -T --no-deps "$app" npm ci || exit 1
done

if [ "$alvo" != web ]; then
  docker compose up -d --wait db >/dev/null 2>&1 || { echo "O banco não subiu" >&2; exit 1; }
  etapa api-lint api "npm run format:check && npm run lint && npm run typecheck"
  etapa api-unitarios api "npm test"
  etapa api-e2e api "npm run test:e2e"
fi
if [ "$alvo" != api ]; then
  etapa web-build web "npm run format:check && npm run build"
  etapa web-testes web "npm test"
fi

falhas=0
for i in "${!pids[@]}"; do
  if wait "${pids[$i]}"; then
    echo "OK     ${nomes[$i]}"
  else
    falhas=$((falhas + 1))
    echo "FALHOU ${nomes[$i]}"
    tail -n 60 "$logs/${nomes[$i]}" | sed 's/^/       /'
  fi
done
exit $((falhas > 0))
