import { revalidatePath, revalidateTag } from "next/cache";
import { type NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const secret = body.secret || request.nextUrl.searchParams.get("secret");

    const expectedSecret = process.env.REVALIDATION_SECRET || "indiscreener_revalidate_secret_key";
    if (secret !== expectedSecret) {
      return NextResponse.json({ message: "Invalid revalidation secret" }, { status: 401 });
    }

    const { tag, path, symbol } = body;

    if (tag) {
      // @ts-expect-error Next.js 16 cache revalidation signature
      revalidateTag(tag);
    }

    if (path) {
      revalidatePath(path);
    }

    if (symbol) {
      revalidatePath(`/stocks/${symbol}`);
      revalidatePath("/screener");
      revalidatePath("/market");
    }

    return NextResponse.json({
      revalidated: true,
      timestamp: Date.now(),
      tag: tag || null,
      path: path || null,
      symbol: symbol || null,
    });
  } catch (error) {
    return NextResponse.json(
      { message: "Error during revalidation", error: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}
