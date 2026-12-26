import { cache } from "react";
import { loadCourse } from "@/lib/content/client";

/**
 * The course for one server render. `generateMetadata` and the page share it. Next.js keeps good
 * answers, but not failed ones, so without this a page asks a failing Supabase twice.
 */
export const getCourse = cache(() => loadCourse());
