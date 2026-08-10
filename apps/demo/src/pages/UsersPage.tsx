import { UserAvatar } from "../components/UserAvatar";
import { useTeams } from "../hooks/useTeams";
import { useUsers } from "../hooks/useUsers";

export function UsersPage() {
  const users = useUsers();
  const teams = useTeams();
  const teamName = (id: string) =>
    (teams as any[] | undefined)?.find((t) => t._id === id)?.name ?? "—";

  return (
    <section>
      <header className="page-header">
        <div>
          <h1>Users</h1>
          <p className="muted">Directory used for assignment and comments.</p>
        </div>
      </header>
      {users === undefined ? (
        <p className="muted">Loading…</p>
      ) : (
        <ul className="user-list">
          {users.map((u: any) => (
            <li key={u._id} className="user-row">
              <UserAvatar name={u.name} color={u.avatarColor} size={36} />
              <div>
                <strong>{u.name}</strong>
                <div className="muted">
                  {u.email} · {teamName(u.teamId)}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
