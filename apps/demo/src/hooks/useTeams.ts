import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";

export function useTeams() {
  return useQuery(api.teams.list, {});
}
