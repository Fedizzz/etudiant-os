import { HeadContent, Scripts, createRootRoute } from '@tanstack/react-router'
import { head } from '../shell.gen'

// Étudiant.OS est une application d'une seule page (son propre routeur) : cette coquille TanStack Start
// ne fait que fournir l'en-tête de la page, le serveur (/api/entitlement) et le point de montage #root.
export const Route = createRootRoute({
  head: () => head,
  shellComponent: RootDocument,
})

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <head>
        <HeadContent />
      </head>
      <body>
        <div id="root" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: '<div id="boot" role="status">Chargement d’Étudiant.OS…</div>' }} />
        {children}
        <Scripts />
      </body>
    </html>
  )
}
