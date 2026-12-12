import { createFileRoute } from '@tanstack/react-router'
import { handle } from '../../../supabase/functions/entitlement/handler.ts'
import { config } from '../shell.gen'

// Droit d'accès par abonnement. Les appels à l'API Whop passent par le proxy de Whop (qui ajoute la clé du compte).
const run = ({ request }: { request: Request }) =>
  handle(request, { ...config, ...(process.env as Record<string, string | undefined>) })

export const Route = createFileRoute('/api/entitlement')({
  server: { handlers: { GET: run, OPTIONS: run } },
})
