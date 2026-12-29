import { es, type TranslationCatalog } from "./es";

export type LanguageCode = "es";

const catalogs: Record<LanguageCode, TranslationCatalog> = { es };

export function getTranslations(language: LanguageCode = "es"): TranslationCatalog {
  return catalogs[language];
}

export const t = getTranslations("es");
