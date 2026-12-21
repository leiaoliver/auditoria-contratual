import { AppHeader } from "@/components/organisms/app-header";
import { logout } from "@/actions/auth";
import { getCurrentUser } from "@/services/session";

export async function HeaderSection({ section }: { section: "exceptions" | "reviews" }) {
  const user = await getCurrentUser();
  return <AppHeader user={user} section={section} logoutAction={logout} />;
}

export function HeaderFallback() {
  return <header className="h-14 border-b border-border bg-background" />;
}
