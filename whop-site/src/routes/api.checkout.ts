import { createFileRoute } from '@tanstack/react-router'
import { handleCheckout } from '../../../supabase/functions/entitlement/handler.ts'
import { config } from '../shell.gen'

// Lien de paiement Whop propre au compte connecté (métadonnée uid) et retour sur le site après l'achat.
const run = ({ request }: { request: Request }) =>
  handleCheckout(request, { ...config, ...(process.env as Record<string, string | undefined>) }, 'https://etudiant-os.whop.site')

export const Route = createFileRoute('/api/checkout')({
  server: { handlers: { POST: run, OPTIONS: run } },
})
