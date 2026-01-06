import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth/AuthCard";
import { LoginForm } from "@/components/auth/LoginForm";
import { getSessionUser } from "@/lib/auth";

export default async function LoginPage() {
  const user = await getSessionUser();
  if (user) {
    redirect("/dashboard");
  }

  return (
    <AuthCard
      title="Welcome back"
      subtitle="Sign in to see your money plan"
      footer={
        <span>
          Need an account? <Link href="/register" className="text-primary">Create one</Link>
        </span>
      }
    >
      <LoginForm />
    </AuthCard>
  );
}
