import { z } from 'zod';

export const loginFormSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const registerFormSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
  email: z.string().trim().email('Enter a valid email address').max(160),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password is too long'),
});

export const taskFormSchema = z.object({
  title: z.string().trim().min(1, 'Task title is required').max(200),
  description: z.string().max(2000).default(''),
  category: z.string().trim().min(1).max(60).default('General'),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  status: z.enum(['pending', 'in_progress', 'completed', 'archived']).default('pending'),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format')
    .nullable()
    .optional(),
  recurrence: z.enum(['none', 'daily', 'weekly', 'monthly']).default('none'),
  dependsOnTaskId: z.string().nullable().optional(),
});

export const eventFormSchema = z.object({
  title: z.string().trim().min(1, 'Event title is required').max(200),
  description: z.string().max(2000).default(''),
  category: z.string().trim().min(1).max(60).default('Work'),
  location: z.string().max(200).default(''),
  startTime: z.string().min(1, 'Start time is required'),
  endTime: z.string().min(1, 'End time is required'),
  recurrence: z.enum(['none', 'daily', 'weekly', 'monthly']).default('none'),
  reminderMinutes: z.number().int().min(0).max(10080).default(15),
});

export const noteFormSchema = z.object({
  title: z.string().trim().min(1, 'Note title is required').max(200),
  content: z.string().max(50000).default(''),
  folder: z.string().trim().min(1).max(60).default('General'),
  tags: z.array(z.string().max(32)).max(12).default([]),
  favorite: z.boolean().default(false),
});

export const habitFormSchema = z.object({
  name: z.string().trim().min(1, 'Habit name is required').max(120),
  category: z.string().trim().min(1).max(60).default('Health'),
  targetPerWeek: z.number().int().min(1).max(7).default(5),
  reminderTime: z.string().nullable().optional(),
});

export const transactionFormSchema = z.object({
  accountId: z.string().min(1, 'Select an account'),
  type: z.enum(['income', 'expense']),
  amountDollars: z
    .string()
    .regex(/^\d+(\.\d{1,2})?$/, 'Enter a valid positive amount (e.g. 24.50)'),
  category: z.string().trim().min(1, 'Category is required').max(60),
  description: z.string().max(300).default(''),
  occurredOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
  recurrence: z.enum(['none', 'daily', 'weekly', 'monthly']).default('none'),
});

export const savingsGoalFormSchema = z.object({
  name: z.string().trim().min(1, 'Goal name is required').max(120),
  targetDollars: z.string().regex(/^\d+(\.\d{1,2})?$/, 'Enter a valid target amount'),
  category: z.string().trim().min(1).max(60).default('Savings'),
  targetDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format')
    .nullable()
    .optional(),
});

export const smartLinkFormSchema = z.object({
  title: z.string().trim().min(1, 'Link title is required').max(100),
  url: z
    .string()
    .trim()
    .url('Enter a valid URL')
    .refine((value) => {
      try {
        const u = new URL(value);
        return u.protocol === 'http:' || u.protocol === 'https:';
      } catch {
        return false;
      }
    }, 'Only http:// and https:// URLs are permitted'),
  description: z.string().max(240).default(''),
  category: z.enum(['Work', 'Docs', 'Finance', 'Health', 'Tools', 'Personal']).default('Work'),
  pinned: z.boolean().default(false),
});

export type LoginFormValues = z.infer<typeof loginFormSchema>;
export type RegisterFormValues = z.infer<typeof registerFormSchema>;
export type TaskFormValues = z.infer<typeof taskFormSchema>;
export type EventFormValues = z.infer<typeof eventFormSchema>;
export type NoteFormValues = z.infer<typeof noteFormSchema>;
export type HabitFormValues = z.infer<typeof habitFormSchema>;
export type TransactionFormValues = z.infer<typeof transactionFormSchema>;
export type SavingsGoalFormValues = z.infer<typeof savingsGoalFormSchema>;
export type SmartLinkFormValues = z.infer<typeof smartLinkFormSchema>;
