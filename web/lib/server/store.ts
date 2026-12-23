import { fileStore } from "./fileStore";
import { supabaseStore } from "./supabaseStore";

/** Supabase when its keys are set, otherwise a file on this computer. */
export const usingSupabase = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);
export const store = usingSupabase ? supabaseStore : fileStore;
