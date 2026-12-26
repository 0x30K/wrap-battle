import Image from "next/image";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/format";
import { SetupNotice } from "@/components/SetupNotice";
import { LoginForm } from "@/components/LoginForm";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  if (!isSupabaseConfigured()) {
    return <SetupNotice />;
  }

  const params = await searchParams;
  const nextPath = params.next?.startsWith("/") ? params.next : "/";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect(nextPath);
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-4 py-10">
      <div className="wb-card w-full max-w-lg rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <Image
            src="/images/wrap-battle-logo.png"
            alt="Wrap Battle logo"
            width={220}
            height={170}
            className="h-32 sm:h-36 w-auto object-contain drop-shadow"
            priority
          />
          <h1 className="text-3xl font-extrabold text-slate-900">
            Welcome to Wrap Battle
          </h1>
          <p className="text-slate-700 text-lg">
            The simple family gift exchange. No passwords, no ads, no confusion.
          </p>
        </div>

        <LoginForm nextPath={nextPath} initialError={params.error} />
      </div>
    </main>
  );
}
