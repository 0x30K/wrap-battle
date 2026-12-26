import Image from "next/image";
import { KeyRound, Database, CheckCircle2 } from "lucide-react";

export function SetupNotice() {
  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <div className="wb-card w-full max-w-xl rounded-3xl p-8 space-y-6">
        <div className="flex flex-col items-center text-center gap-3">
          <Image
            src="/images/wrap-battle-logo.png"
            alt="Wrap Battle logo"
            width={180}
            height={140}
            className="h-28 w-auto object-contain"
            priority
          />
          <h1 className="text-3xl font-extrabold text-slate-900">
            Almost Ready to Unwrap!
          </h1>
          <p className="text-slate-700 text-lg">
            Finish connecting your Supabase project (
            <code className="bg-amber-100 text-amber-900 px-2 py-0.5 rounded font-bold text-base">
              ofbaerbamxsozlxgnmsp
            </code>
            ) in two quick steps:
          </p>
        </div>

        <ol className="space-y-4">
          <li className="flex items-start gap-3 bg-amber-50 border-2 border-amber-200 rounded-2xl p-4">
            <Database className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-extrabold text-slate-900">
                1. Run the database schema
              </p>
              <p className="text-slate-700 text-base">
                Open your Supabase SQL Editor and run{" "}
                <code className="font-bold text-sm bg-white px-1.5 py-0.5 rounded border">
                  supabase/migrations/001_wrap_battle_schema.sql
                </code>
                .
              </p>
            </div>
          </li>

          <li className="flex items-start gap-3 bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-4">
            <KeyRound className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-extrabold text-slate-900">
                2. Paste your publishable key
              </p>
              <p className="text-slate-700 text-base">
                Add your key to{" "}
                <code className="font-bold text-sm bg-white px-1.5 py-0.5 rounded border">
                  .env.local
                </code>{" "}
                as{" "}
                <code className="font-bold text-sm bg-white px-1.5 py-0.5 rounded border">
                  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
                </code>{" "}
                and restart the dev server.
              </p>
            </div>
          </li>
        </ol>

        <div className="flex items-center justify-center gap-2 text-slate-600 text-sm font-semibold">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>Passwordless Email &amp; SMS Magic Link Auth ready to go</span>
        </div>
      </div>
    </main>
  );
}
