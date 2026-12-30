export const SIGNATURE_TEMPLATE_NAME = 'signature';

export const REMINDER_TEMPLATE_FIELDS = [
  {
    field: 'pre_overdue_template',
    radioLabel: 'Pre-overdue',
    selectLabel: 'Pre-overdue email template',
  },
  {
    field: 'overdue_1_template',
    radioLabel: 'Overdue 1',
    selectLabel: 'Overdue reminder 1 email template',
  },
  {
    field: 'overdue_2_template',
    radioLabel: 'Overdue 2',
    selectLabel: 'Overdue reminder 2 email template',
  },
  {
    field: 'overdue_more_template',
    radioLabel: 'Overdue 3+',
    selectLabel: 'Overdue reminder 3+ email template',
  },
] as const;

export type ReminderTemplateField =
  (typeof REMINDER_TEMPLATE_FIELDS)[number]['field'];

export type ReminderTemplateAssignments = Record<
  ReminderTemplateField,
  string | null
>;

export function isReminderTemplateSelectable(name: string): boolean {
  return name !== SIGNATURE_TEMPLATE_NAME;
}

export function getReminderTemplateAssignments(
  source: Record<ReminderTemplateField, string | null>,
): ReminderTemplateAssignments {
  return {
    pre_overdue_template: source.pre_overdue_template,
    overdue_1_template: source.overdue_1_template,
    overdue_2_template: source.overdue_2_template,
    overdue_more_template: source.overdue_more_template,
  };
}

export function hasAllReminderTemplates(
  assignments: ReminderTemplateAssignments,
): boolean {
  return REMINDER_TEMPLATE_FIELDS.every(({ field }) => assignments[field]);
}
