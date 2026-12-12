import { createFileRoute } from '@tanstack/react-router'

// Toutes les adresses du site (/, /app, /connexion…) : l'application les gère elle-même une fois chargée.
export const Route = createFileRoute('/$')({ component: () => null })
