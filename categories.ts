import type { TransactionType } from './types';

export interface CategoryDefinition {
  id: string;
  label: string;
  type: TransactionType;
}

export const EXPENSE_CATEGORIES: readonly CategoryDefinition[] = [
  { id: 'housing', label: 'Housing & Rent', type: 'expense' },
  { id: 'groceries', label: 'Groceries', type: 'expense' },
  { id: 'utilities', label: 'Utilities & Internet', type: 'expense' },
  { id: 'dining', label: 'Dining & Coffee', type: 'expense' },
  { id: 'transport', label: 'Transport & Fuel', type: 'expense' },
  { id: 'healthcare', label: 'Healthcare', type: 'expense' },
  { id: 'education', label: 'Education & School', type: 'expense' },
  { id: 'family_care', label: 'Family & Childcare', type: 'expense' },
  { id: 'subscriptions', label: 'Subscriptions', type: 'expense' },
  { id: 'shopping', label: 'Household & Apparel', type: 'expense' },
  { id: 'travel', label: 'Travel', type: 'expense' },
  { id: 'other_expense', label: 'Other Expense', type: 'expense' },
] as const;

export const INCOME_CATEGORIES: readonly CategoryDefinition[] = [
  { id: 'salary', label: 'Salary', type: 'income' },
  { id: 'freelance', label: 'Freelance & Consulting', type: 'income' },
  { id: 'investments', label: 'Dividends & Interest', type: 'income' },
  { id: 'rental', label: 'Rental Income', type: 'income' },
  { id: 'reimbursement', label: 'Reimbursement', type: 'income' },
  { id: 'other_income', label: 'Other Income', type: 'income' },
] as const;

export const ALL_CATEGORIES: readonly CategoryDefinition[] = [
  ...EXPENSE_CATEGORIES,
  ...INCOME_CATEGORIES,
] as const;

export function getCategoryLabel(categoryId: string): string {
  if (categoryId === 'overall') {
    return 'All Expense Categories';
  }
  const found = ALL_CATEGORIES.find((c) => c.id === categoryId);
  return found ? found.label : categoryId;
}
