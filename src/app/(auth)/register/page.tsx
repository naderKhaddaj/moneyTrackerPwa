import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth/AuthCard";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { getSessionUser } from "@/lib/auth";

export default async function RegisterPage() {
  const user = await getSessionUser();
  if (user) {
    redirect("/dashboard");
  }

  return (
    <AuthCard
      title="Create your account"
      subtitle="Track salary, savings, and expenses on any device"
      footer={
        <span>
          Already have an account? <Link href="/login" className="text-primary">Sign in</Link>
        </span>
      }
    >
      <RegisterForm />
    </AuthCard>
  );
}
