# Abonnement Kardo (Whop + Supabase)

L'application reste sur GitHub Pages. Whop gère le paiement, le paiement unique (accès à vie, 39,99 €) ; une fonction Supabase
(`supabase/functions/entitlement`) dit à l'application si l'utilisateur a le droit d'entrer.

- Produit Whop : `prod_1IBBKK522AM87` (plan à vie `plan_f13aUBj7XcFY3`, 39,99 € une seule fois ; anciens plans mensuel/annuel masqués). Essai gratuit de 5 jours sans carte géré par le site (variable `TRIAL_DAYS`, 5 par défaut).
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

## Compte à rebours et offre « avant la fin de l'essai »
- À chaque ouverture de l'application (pendant l'essai gratuit de 5 jours), une carte affiche les jours restants et propose le prix réduit : **29,99 €** au lieu de **39,99 €**, paiement unique à vie. Elle se ferme pour la session et revient à la visite suivante.
- Le prix réduit est une variante Whop masquée du même produit (`plan_OBrTZ0yWfsg99`). C'est le serveur (`POST /api/checkout`) qui choisit la variante d'après la date de création du compte : un compte hors essai paie 39,99 € (`plan_f13aUBj7XcFY3`). Le client ne peut pas réclamer la réduction.

## Assistant IA (messages écrits ou vocaux)
- Bouton ✨ dans l'application (version avec compte). L'IA (Claude, modèle `claude-haiku-5-5` par défaut) reçoit le message et un résumé compact des données, et **propose des appels d'outils** (ajouter une tâche, une corvée, un événement, une routine, une dépense, des courses ; terminer, reporter, supprimer). L'application les valide (`src/assistant.ts`) et les applique sur ses propres données, avec « Annuler ». Le serveur ne lit ni n'écrit aucune donnée.
- Voix : reconnaissance vocale du navigateur (aucun envoi d'audio à Kardo).
- Route : `POST /api/assistant` (`whop-site/src/routes/api.assistant.ts`, logique dans `supabase/functions/entitlement/handler.ts`). Réservée aux comptes ayant accès (offert, essai, achat à vie).
- **Activation (une seule fois)** : (1) secret de l'app `ANTHROPIC_API_KEY` : `whop apps secrets set --secret ANTHROPIC_API_KEY=…` ; (2) exécuter dans Supabase (éditeur SQL) `supabase/migrations/20261217000001_assistant_usage.sql` (limite de messages par jour). Réglages facultatifs : `ASSISTANT_DAILY_LIMIT` (30 par défaut), `ASSISTANT_MODEL`. Tant que la clé est absente, le bouton reste masqué.
