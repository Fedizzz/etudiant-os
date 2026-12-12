# Abonnement Étudiant.OS (Whop + Supabase)

L'application reste sur GitHub Pages. Whop gère le paiement, l'essai de 14 jours et l'abonnement ; une fonction Supabase
(`supabase/functions/entitlement`) dit à l'application si l'utilisateur a le droit d'entrer.

- Produit Whop : `prod_1IBBKK522AM87` (Mensuel 3,99 €, Annuel 29,99 €, essai 14 jours).
- Comptes créés avant `LEGACY_CUTOFF` : accès gratuit permanent. Les autres : essai/abonnement Whop requis (même e-mail).
- Le contrôle est côté application (« souple ») ; un contrôle strict demanderait une table Supabase + RLS.

## Mise en service (dans cet ordre)
1. Déployer la fonction : `supabase functions deploy entitlement --project-ref vcmlyydehmtelxkiorbr`
2. Secrets de la fonction : `supabase secrets set WHOP_API_KEY=… LEGACY_CUTOFF=2026-12-13T00:00:00Z --project-ref …`
   (`WHOP_API_KEY` = clé API Whop ; `LEGACY_CUTOFF` = heure exacte du lancement.)
3. GitHub → Settings → Variables → `BILLING` = `1`, puis relancer le déploiement : l'abonnement devient obligatoire.
4. Retour arrière : remettre `BILLING` à `0` et redéployer.

## Variante hébergée chez Whop (`whop-site/`)
Coquille TanStack Start (exigée par Whop) qui sert l'application telle quelle + `/api/entitlement` (même logique, via le proxy Whop : aucune clé à fournir).
- Construire/prévisualiser : `cd whop-site && npm install && npx whop apps deploy --preview true` (aucun effet sur le site public).
- Mettre en ligne : `whop apps builds promote <id>` (retour arrière : promouvoir l'ancien build).
- Variables facultatives au build : `LEGACY_CUTOFF` (comptes créés avant = gratuits), `WHOP_PRODUCT_ID`.
- Supabase → Authentication → URL : ajouter `https://etudiant-os.whop.site` (Site URL / Redirect URLs).
