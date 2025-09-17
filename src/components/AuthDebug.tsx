import { useAuth } from "@/hooks/useAuth";

export function AuthDebug() {
  const { user, profile, loading } = useAuth();

  return (
    <div className="fixed top-4 right-4 bg-black text-white p-4 rounded-lg text-xs z-50 max-w-sm">
      <h3 className="font-bold mb-2">Auth Debug Info:</h3>
      <p>Loading: {loading ? 'YES' : 'NO'}</p>
      <p>User: {user ? user.email : 'null'}</p>
      <p>Profile: {profile ? `${profile.role} - ${profile.email}` : 'null'}</p>
      <p>User ID: {user ? user.id : 'none'}</p>
      {profile && (
        <div className="mt-2">
          <p>Profile Role: {profile.role}</p>
          <p>Profile Name: {profile.full_name || 'No name'}</p>
        </div>
      )}
    </div>
  );
}