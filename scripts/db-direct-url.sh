# Sourced by scripts/vercel-build.sh. Makes sure DATABASE_URL_UNPOOLED (the direct,
# non-pooled connection Prisma uses for migrations) is set. Never prints connection strings.
#
# Order: DATABASE_URL_UNPOOLED, then POSTGRES_URL_NON_POOLING (also set by the Vercel-Neon
# integration), then DATABASE_URL. A Neon pooled host has "-pooler" in its name; the direct
# host is the same without it, so that suffix is removed.

if [ -z "${DATABASE_URL:-}" ]; then
  echo "DATABASE_URL is not set. In Vercel: Storage -> connect a Neon database to this project, or add DATABASE_URL in Settings -> Environment Variables." >&2
  exit 1
fi

if [ -n "${DATABASE_URL_UNPOOLED:-}" ]; then
  echo "Direct database URL: DATABASE_URL_UNPOOLED"
elif [ -n "${POSTGRES_URL_NON_POOLING:-}" ]; then
  export DATABASE_URL_UNPOOLED="$POSTGRES_URL_NON_POOLING"
  echo "Direct database URL: POSTGRES_URL_NON_POOLING"
else
  case "$DATABASE_URL" in
    *-pooler.*)
      export DATABASE_URL_UNPOOLED="$(printf '%s' "$DATABASE_URL" | sed 's/-pooler\././')"
      echo "Direct database URL: DATABASE_URL with the Neon -pooler suffix removed"
      ;;
    *)
      export DATABASE_URL_UNPOOLED="$DATABASE_URL"
      echo "Direct database URL: DATABASE_URL (no separate direct URL set)"
      ;;
  esac
fi
