import type { Metadata } from "next";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { isOwnerRegistered } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Claim owner account",
};

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  let ownerExists = false;
  try {
    ownerExists = await isOwnerRegistered();
  } catch {
    ownerExists = false;
  }

  return <RegisterForm ownerExists={ownerExists} />;
}
