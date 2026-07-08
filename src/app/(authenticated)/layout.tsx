import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import { SESSION_COOKIE_NAME, verifySessionCookie, findUserById } from "@/lib/auth";
import { getServiceClient } from "@/lib/db";

import { GlobalMentor } from "@/components/GlobalMentor";

/**
 * Layout shared by every page under (authenticated)/. Verifies the
 * session cookie server-side and redirects to /signup if absent.
 *
 * The pages themselves are client components; this layout does the auth
 * gate so the client code can focus on rendering.
 */
export default async function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = verifySessionCookie(cookies().get(SESSION_COOKIE_NAME)?.value);
  if (!session) {
    redirect("/login");
  }
  // Re-fetch role on every request so a privilege revocation takes
  // effect on the next navigation.
  const user = await findUserById(getServiceClient(), session.userId);
  if (!user) {
    redirect("/login");
  }
  if (user.is_deleted) {
    redirect("/account/deletion-pending");
  }
  return (
    <div className="mx-auto flex max-w-6xl gap-6 px-4 py-8 sm:px-6">
      <Sidebar />
      <div className="min-w-0 flex-1">{children}</div>
      <GlobalMentor />
    </div>
  );
}
