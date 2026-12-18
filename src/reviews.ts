/* Avis d'étudiants affichés sur la landing. Vide tant qu'il n'y a pas de vrais retours : la section n'apparaît alors pas.
 * Ajoute ici UNIQUEMENT des avis réels (avec l'accord de la personne), par ex. { name: "Camille", school: "L2 Éco, Lyon", text: "…" }. */
export interface Review { name: string; school: string; text: string }
export const REVIEWS: Review[] = [];
