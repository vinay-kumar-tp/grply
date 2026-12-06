import { LogIn, LogOut, PlugZap } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { getCurrentUser } from "@/lib/auth/current-user";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const providerLabel: Record<string, string> = {
  google: "Signed in with Google",
  email: "Signed in with an email link",
};

/** Reads the session, so it renders inside <Suspense> on the Me page. */
export async function AccountPanel() {
  if (!isSupabaseConfigured()) {
    return (
      <EmptyState icon={PlugZap} title="Sign-in isn't connected yet">
        <p>
          This copy of GRPLY has no Supabase project configured. Add the keys from{" "}
          <code className="rounded bg-sunken px-1.5 py-0.5 text-sm">.env.example</code> to{" "}
          <code className="rounded bg-sunken px-1.5 py-0.5 text-sm">.env.local</code>.
        </p>
      </EmptyState>
    );
  }

  const user = await getCurrentUser();

  if (!user) {
    return (
      <EmptyState
        icon={LogIn}
        title="Sign in to set up your profile"
        action={
          <ButtonLink href="/sign-in?next=/me" size="lg">
            Sign in
          </ButtonLink>
        }
      >
        <p>Your profile is only visible to members of your communities.</p>
      </EmptyState>
    );
  }

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 sm:flex-row sm:items-center">
      <Avatar name={user.name} src={user.avatarUrl} size="lg" />
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-lg font-bold">{user.name}</h2>
        {user.email && <p className="truncate text-sm text-ink-muted">{user.email}</p>}
        {user.provider && providerLabel[user.provider] && (
          <p className="mt-1 text-xs text-ink-subtle">{providerLabel[user.provider]}</p>
        )}
      </div>
      <form action="/auth/sign-out" method="post">
        <Button type="submit" variant="secondary" size="sm" icon={<LogOut aria-hidden className="size-4" />}>
          Sign out
        </Button>
      </form>
    </section>
  );
}
