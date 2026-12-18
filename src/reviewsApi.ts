/* Avis d'étudiants : appels à la base. Les règles (ancienneté, consentement, modération, droits) sont appliquées côté base. */
import type { SupabaseClient } from "@supabase/supabase-js";

export interface PublicReview { name: string; school: string | null; text: string; rating: number }
export interface MyReview { rating: number; body: string; display_name: string; school: string | null; status: "pending" | "approved" | "rejected" | "hidden" }
export interface AdminReview { id: string; rating: number; body: string; display_name: string; school: string | null; status: MyReview["status"]; created_at: string; email: string | null; user_id: string }
export interface ReviewInput { rating: number; body: string; display_name: string; school: string; consent: boolean }

async function rpc<T>(sb: SupabaseClient, fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await sb.rpc(fn, args);
  if (error) throw error;
  return data as T;
}
export const publicReviews = (sb: SupabaseClient) => rpc<PublicReview[]>(sb, "public_reviews");
export const myReview = (sb: SupabaseClient) => rpc<MyReview | null>(sb, "my_review");
export const submitReview = (sb: SupabaseClient, p: ReviewInput) => rpc<{ status: string }>(sb, "submit_review", { p });
export const deleteMyReview = (sb: SupabaseClient) => rpc<void>(sb, "delete_my_review");
export const adminReviews = (sb: SupabaseClient, status?: string) => rpc<AdminReview[]>(sb, "admin_list_reviews", { p_status: status ?? null });
export const adminSetReview = (sb: SupabaseClient, id: string, status: MyReview["status"], reason?: string) => rpc<void>(sb, "admin_set_review_status", { p_id: id, p_status: status, p_reason: reason ?? null });
