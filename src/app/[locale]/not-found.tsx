import { headers } from "next/headers";
import { NotFoundContent } from "@/components/site/NotFoundContent";

export default async function LocaleNotFound() {
  const locale = (await headers()).get("x-krk-locale") === "en" ? "en" : "pl";
  return <NotFoundContent locale={locale} />;
}
