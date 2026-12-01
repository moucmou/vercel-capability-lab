export const dynamic = "force-dynamic";

export default function ThrowPage(): never {
  throw new Error("CAP_INTENTIONAL_PAGE_ERROR");
}
