import { createFileRoute } from '@tanstack/react-router'
import { handleAssistant } from '../../../supabase/functions/entitlement/handler.ts'
import { config } from '../shell.gen'

// Assistant IA : l'IA propose des actions, l'application les exécute. Clé Anthropic = secret de l'app (ANTHROPIC_API_KEY).
const run = ({ request }: { request: Request }) =>
  handleAssistant(request, { ...config, ...(process.env as Record<string, string | undefined>) })

export const Route = createFileRoute('/api/assistant')({
  server: { handlers: { POST: run, OPTIONS: run } },
})
