import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { CopilotLayout } from "@/components/dashboard/CopilotLayout";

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
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    redirect("/login");
  }

  return (
    <CopilotLayout>
      {children}
    </CopilotLayout>
  );
}
