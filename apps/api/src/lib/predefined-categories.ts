export interface PredefinedCategory {
  id: string;
  name: string;
  isCustom: false;
}

export const PREDEFINED_CATEGORIES: PredefinedCategory[] = [
  { id: "food", name: "Food", isCustom: false },
  { id: "transport", name: "Transport", isCustom: false },
  { id: "entertainment", name: "Entertainment", isCustom: false },
  { id: "utilities", name: "Utilities", isCustom: false },
  { id: "shopping", name: "Shopping", isCustom: false },
  { id: "health", name: "Health", isCustom: false },
  { id: "other", name: "Other", isCustom: false },
];
