import { useEffect, useMemo } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";

/**
 * Every screen under app/project/[id]/... needs a real, positive-integer
 * project id before it's allowed to read or write anything. Route params
 * can briefly be undefined/an array/a non-numeric string during
 * navigation, and coercing that straight to Number() and trusting it is
 * exactly how a screen ends up calling addFundEntry / addExpense / etc.
 * with projectId = NaN, which the SQLite bridge turns into NULL — hence
 * "NOT NULL constraint failed: fund_entries.projectId".
 *
 * This hook centralizes the check: it returns a valid numeric id, or
 * `null` while automatically sending the user back to the project list
 * (they must open/select a project first — they're never left on a
 * screen that lets them submit a form with no project attached).
 */
export function useProjectId(): number | null {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const router = useRouter();

  const projectId = useMemo(() => {
    const raw = Array.isArray(params.id) ? params.id[0] : params.id;
    if (raw === undefined || raw === null || raw === "") return null;
    const n = Number(raw);
    return Number.isInteger(n) && n > 0 ? n : null;
  }, [params.id]);

  useEffect(() => {
    if (projectId === null) {
      router.replace("/");
    }
  }, [projectId, router]);

  return projectId;
}
