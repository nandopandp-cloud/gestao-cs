import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getScope } from "@/lib/session";

const DATA_URL = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/;

/** Foto da colaboradora. Só quem pode ver a carteira dela recebe a imagem. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response(null, { status: 404 });

  const scope = await getScope();
  const [row] = await db
    .select({ avatar: schema.collaborators.avatar, portfolioId: schema.collaborators.portfolioId })
    .from(schema.collaborators)
    .where(eq(schema.collaborators.id, id));
  // Admin vê todas; gestora só as da própria carteira.
  const visible = !!row && (scope.isAdmin || row.portfolioId === scope.portfolioId);
  const match = row?.avatar && visible ? DATA_URL.exec(row.avatar) : null;
  if (!match) return new Response(null, { status: 404 });

  return new Response(Buffer.from(match[2], "base64"), {
    headers: {
      "Content-Type": match[1],
      // A URL muda a cada troca de foto (?v=), então pode ficar em cache no navegador.
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
