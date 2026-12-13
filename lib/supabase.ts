import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabase = supabaseUrl && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

export const mediaBucket = "kyantra-media";

export type ProjectCategory =
  | "Hardware Projects"
  | "Software Projects"
  | "Hardware + Software Projects";

export interface Project {
  id: string;
  title: string;
  description: string;
  category: ProjectCategory;
  tech_stack: string[];
  media: { url: string; type: "image" | "video"; path?: string }[];
  created_at: string;
}

export interface ProjectComment {
  id: string;
  project_id: string;
  name: string;
  comment: string;
  created_at: string;
}

export const categories: ProjectCategory[] = [
  "Hardware Projects",
  "Software Projects",
  "Hardware + Software Projects",
];
