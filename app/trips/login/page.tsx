import { redirect } from "next/navigation";
import { isSignedIn, isTripsConfigured, signIn } from "@/lib/trips/auth";

async function login(formData: FormData) {
  "use server";
  const ok = await signIn(String(formData.get("password") ?? ""));
  redirect(ok ? "/trips" : "/trips/login?error=1");
}

export default async function TripsLogin({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (await isSignedIn()) redirect("/trips");
  const { error } = await searchParams;
  return (
    <div className="page">
      <section className="panel login">
        <h1>Trip Atlas</h1>
        {isTripsConfigured() ? (
          <form action={login}>
            <div className="field">
              <label htmlFor="password">Password</label>
              <input
                id="password" name="password" type="password" required autoFocus
                autoComplete="current-password"
              />
            </div>
            {error && <p className="error" role="alert">That password isn’t right.</p>}
            <button className="primary">Sign in</button>
          </form>
        ) : (
          <p>
            Not set up yet. Add TRIPS_PASSWORD (10 characters or more), TRIPS_GITHUB_REPO and
            TRIPS_GITHUB_TOKEN to the site’s environment variables, then redeploy.
          </p>
        )}
      </section>
    </div>
  );
}
