import { NextRequest, NextResponse } from "next/server";
import { readLocalMockObject } from "@/lib/storage";

// Substitui uma URL presigned do R2 quando nao ha credenciais reais configuradas
// (desenvolvimento local — ver src/lib/storage.ts). Nunca deve responder em producao:
// la, getDownloadUrl() sempre retorna uma URL presigned real do R2, nunca esta rota.
export async function GET(request: NextRequest) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Nao disponivel." }, { status: 404 });
  }

  const key = request.nextUrl.searchParams.get("key");
  if (!key) {
    return NextResponse.json({ error: "Parametro key ausente." }, { status: 400 });
  }

  const object = await readLocalMockObject(key);
  if (!object) {
    return NextResponse.json({ error: "Arquivo nao encontrado no storage local." }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(object.buffer), {
    headers: {
      "Content-Type": object.contentType,
      "Content-Disposition": `inline; filename="${key.split("/").pop()}"`,
    },
  });
}
