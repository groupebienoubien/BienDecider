import { ConversationWorkspace } from "./workspace";

export default async function ProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ conversation?: string }>;
}) {
  const [{ id: projectId }, { conversation: conversationId }] = await Promise.all([params, searchParams]);
  return <ConversationWorkspace conversationId={conversationId ?? ""} projectId={projectId} />;
}
