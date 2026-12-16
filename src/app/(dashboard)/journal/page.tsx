import type { Metadata } from "next";
import { JournalWorkspace } from "@/components/journal/JournalWorkspace";
import { getAuthenticatedSession } from "@/lib/auth-session";
import { getJournalWorkspaceData } from "@/lib/services/journal";
import { istDateKeySchema } from "@/lib/validators/phase1";

export const metadata: Metadata = {
  title: "Journal & Notes",
};

export const dynamic = "force-dynamic";

export default async function JournalPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const session = await getAuthenticatedSession();
  if (!session) return null;

  const { date } = await searchParams;
  const parsedDate = date ? istDateKeySchema.safeParse(date) : null;
  const initialDateKey = parsedDate?.success ? parsedDate.data : undefined;

  const initialData = await getJournalWorkspaceData(session.user.id);

  return (
    <JournalWorkspace
      initialData={initialData}
      initialDateKey={initialDateKey}
    />
  );
}
