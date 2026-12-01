import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Dashboard } from "@/components/dashboard/Dashboard";
import { SiteHeader } from "@/components/SiteHeader";
import { painelAtivo } from "@/lib/server/painel";

export const metadata: Metadata = {
  title: "Dashboard",
  robots: { index: false, follow: false },
};

export default async function DashboardPage() {
  await connection();
  // Fora da versão de demonstração, a página não existe.
  if (!painelAtivo()) notFound();

  return (
    <>
      <SiteHeader active="dashboard" />
      <Dashboard />
    </>
  );
}
