// Point d'entrée Supabase Edge Functions (Deno). Déploiement : voir BILLING.md.
import { handle } from "./handler.ts";

declare const Deno: { serve: (h: (r: Request) => Response | Promise<Response>) => void; env: { toObject: () => Record<string, string> } };
Deno.serve((req) => handle(req, Deno.env.toObject()));
