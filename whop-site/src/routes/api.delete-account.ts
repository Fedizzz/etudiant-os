import { createFileRoute } from '@tanstack/react-router'
import { handleDeleteAccount } from '../../../supabase/functions/entitlement/handler.ts'
import { config } from '../shell.gen'

// Avant la suppression d'un compte : annule chez Whop ses abonnements à renouvellement (les achats à vie sont conservés).
const run = ({ request }: { request: Request }) =>
  handleDeleteAccount(request, { ...config, ...(process.env as Record<string, string | undefined>) })

export const Route = createFileRoute('/api/delete-account')({
  server: { handlers: { POST: run, OPTIONS: run } },
})
