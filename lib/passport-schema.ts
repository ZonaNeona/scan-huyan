/** Поля паспорта РФ — любая страница/разворот */
export interface PassportFields {
  documentType: string | null;
  pageDescription: string | null;
  lastName: string | null;
  firstName: string | null;
  patronymic: string | null;
  fullName: string | null;
  series: string | null;
  number: string | null;
  seriesNumber: string | null;
  birthDate: string | null;
  birthPlace: string | null;
  gender: string | null;
  issueDate: string | null;
  subdivisionCode: string | null;
  issuedBy: string | null;
  registrationAddress: string | null;
  mrzLine1: string | null;
  mrzLine2: string | null;
  rawVisibleText: string | null;
  confidence: "high" | "medium" | "low" | null;
  notes: string | null;
}

export const EMPTY_PASSPORT_FIELDS: PassportFields = {
  documentType: null,
  pageDescription: null,
  lastName: null,
  firstName: null,
  patronymic: null,
  fullName: null,
  series: null,
  number: null,
  seriesNumber: null,
  birthDate: null,
  birthPlace: null,
  gender: null,
  issueDate: null,
  subdivisionCode: null,
  issuedBy: null,
  registrationAddress: null,
  mrzLine1: null,
  mrzLine2: null,
  rawVisibleText: null,
  confidence: null,
  notes: null,
};

export const FIELD_LABELS: Record<keyof PassportFields, string> = {
  documentType: "Тип документа",
  pageDescription: "Страница / разворот",
  lastName: "Фамилия",
  firstName: "Имя",
  patronymic: "Отчество",
  fullName: "ФИО",
  series: "Серия",
  number: "Номер",
  seriesNumber: "Серия и номер",
  birthDate: "Дата рождения",
  birthPlace: "Место рождения",
  gender: "Пол",
  issueDate: "Дата выдачи",
  subdivisionCode: "Код подразделения",
  issuedBy: "Кем выдан",
  registrationAddress: "Адрес регистрации",
  mrzLine1: "MRZ строка 1",
  mrzLine2: "MRZ строка 2",
  rawVisibleText: "Весь видимый текст",
  confidence: "Уверенность",
  notes: "Примечания",
};

/** Ключевые поля для проверки «нужен ли второй проход» */
export const CRITICAL_KEYS: (keyof PassportFields)[] = [
  "lastName",
  "firstName",
  "series",
  "number",
  "birthDate",
  "issueDate",
];

export function countMissingCritical(fields: PassportFields): number {
  return CRITICAL_KEYS.filter((k) => !fields[k]?.trim()).length;
}

export function mergePassportFields(
  primary: PassportFields,
  secondary: PassportFields
): PassportFields {
  const merged = { ...primary };
  for (const key of Object.keys(EMPTY_PASSPORT_FIELDS) as (keyof PassportFields)[]) {
    const a = primary[key];
    const b = secondary[key];
    if ((!a || (typeof a === "string" && !a.trim())) && b) {
      (merged as Record<string, unknown>)[key] = b;
    }
  }
  return merged;
}
