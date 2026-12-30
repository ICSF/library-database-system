import { useState, type ReactNode, type SubmitEvent } from 'react';
import { trpc } from '../../lib/trpc';
import { getTRPCErrorMessage } from '../../lib/errors';
import { getListRowClass } from '../../lib/listRows';
import { formatDate } from '../../lib/format';
import { useAsyncData } from '../../hooks/useAsyncData';

type ReminderSettings = {
  autoemail: boolean;
  pre_overdue_days: number;
  overdue_interval_days: number;
  pre_overdue_template: string | null;
  overdue_1_template: string | null;
  overdue_2_template: string | null;
  overdue_more_template: string | null;
};

type MemberAutoEmailModalProps = {
  onClose: () => void;
  enabledByMember: Record<string, boolean>;
  onToggleMember: (
    memberId: string,
    checked: boolean,
    savedValue: boolean,
  ) => void;
};

function parsePositiveInteger(value: string): number | null {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : null;
}

function MemberAutoEmailModal({
  onClose,
  enabledByMember,
  onToggleMember,
}: MemberAutoEmailModalProps) {
  const { data, loading, error } = useAsyncData(
    () => trpc.memberList.query({ scope: 'current' }),
    [],
    'Failed to load members:',
  );
  const members = data ?? [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Autoemail by member"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'rgba(0, 0, 0, 0.4)',
      }}
    >
      <div
        style={{
          background: '#fbffff',
          color: '#000011',
          border: '1px solid #34506d',
          boxShadow: '0 2px 6px rgba(0, 0, 0, 0.25)',
          padding: '16px',
          width: 'min(600px, 90vw)',
          maxHeight: '80vh',
          overflowY: 'auto',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '8px',
          }}
        >
          <h3 style={{ margin: 0 }}>Autoemail by member</h3>
          <button type="button" onClick={onClose}>
            Close
          </button>
        </div>

        {loading && <p className="help">Loading members...</p>}
        {error && <p className="error">Unable to load members.</p>}

        {!loading && !error && (
          <table className="list" width="100%">
            <thead>
              <tr className="bg1">
                <th>Name</th>
                <th>Email</th>
                <th>Autoemail</th>
              </tr>
            </thead>
            <tbody>
              {members.map((member, index) => (
                <tr className={getListRowClass(index)} key={member.member_id}>
                  <td>
                    {member.first_name} {member.last_name}
                  </td>
                  <td>{member.email}</td>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Autoemail for ${member.first_name} ${member.last_name}`}
                      checked={
                        enabledByMember[member.member_id] ?? member.autoemail
                      }
                      onChange={(event) =>
                        onToggleMember(
                          member.member_id,
                          event.target.checked,
                          member.autoemail,
                        )
                      }
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function ReminderSettingsForm({
  settings,
  templates,
}: {
  settings: ReminderSettings;
  templates: Array<{ name: string }>;
}) {
  const [saved, setSaved] = useState(settings);
  const [autoEmail, setAutoEmail] = useState(settings.autoemail);
  const [showMemberModal, setShowMemberModal] = useState(false);
  const [enabledByMember, setEnabledByMember] = useState<
    Record<string, boolean>
  >({});
  const [preOverdueDays, setPreOverdueDays] = useState(
    String(settings.pre_overdue_days),
  );
  const [overdueIntervalDays, setOverdueIntervalDays] = useState(
    String(settings.overdue_interval_days),
  );
  const [preOverdueTemplate, setPreOverdueTemplate] = useState(
    settings.pre_overdue_template ?? '',
  );
  const [overdue1Template, setOverdue1Template] = useState(
    settings.overdue_1_template ?? '',
  );
  const [overdue2Template, setOverdue2Template] = useState(
    settings.overdue_2_template ?? '',
  );
  const [overdueMoreTemplate, setOverdueMoreTemplate] = useState(
    settings.overdue_more_template ?? '',
  );
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const selectableTemplates = templates.filter(
    (template) => template.name !== 'signature',
  );

  function handleToggleMember(
    memberId: string,
    checked: boolean,
    savedValue: boolean,
  ) {
    setEnabledByMember((previous) => {
      const next = { ...previous };
      if (checked === savedValue) {
        delete next[memberId];
      } else {
        next[memberId] = checked;
      }
      return next;
    });
    markDirty();
  }

  const saving = status === 'saving';
  const dirty =
    autoEmail !== saved.autoemail ||
    preOverdueDays !== String(saved.pre_overdue_days) ||
    overdueIntervalDays !== String(saved.overdue_interval_days) ||
    preOverdueTemplate !== (saved.pre_overdue_template ?? '') ||
    overdue1Template !== (saved.overdue_1_template ?? '') ||
    overdue2Template !== (saved.overdue_2_template ?? '') ||
    overdueMoreTemplate !== (saved.overdue_more_template ?? '') ||
    Object.keys(enabledByMember).length > 0;

  function markDirty() {
    setStatus('idle');
    setErrorMessage(null);
  }

  async function handleSave() {
    if (saving) {
      return;
    }

    const parsedPreOverdueDays = parsePositiveInteger(preOverdueDays);
    if (parsedPreOverdueDays === null) {
      setErrorMessage(
        'Days before sending a pre-overdue email must be a whole number of at least 1.',
      );
      return;
    }

    const parsedOverdueIntervalDays = parsePositiveInteger(overdueIntervalDays);
    if (parsedOverdueIntervalDays === null) {
      setErrorMessage(
        'Interval between overdue reminders must be a whole number of at least 1.',
      );
      return;
    }

    if (
      autoEmail &&
      (!preOverdueTemplate ||
        !overdue1Template ||
        !overdue2Template ||
        !overdueMoreTemplate)
    ) {
      setErrorMessage(
        'Select an email template for every reminder type before enabling autoemail.',
      );
      return;
    }

    setStatus('saving');
    setErrorMessage(null);

    try {
      const updated = await trpc.reminderSettingsUpdate.mutate({
        autoemail: autoEmail,
        pre_overdue_days: parsedPreOverdueDays,
        overdue_interval_days: parsedOverdueIntervalDays,
        pre_overdue_template: preOverdueTemplate || null,
        overdue_1_template: overdue1Template || null,
        overdue_2_template: overdue2Template || null,
        overdue_more_template: overdueMoreTemplate || null,
        members: Object.entries(enabledByMember).map(
          ([member_id, autoemail]) => ({ member_id, autoemail }),
        ),
      });
      setSaved(updated);
      setAutoEmail(updated.autoemail);
      setPreOverdueDays(String(updated.pre_overdue_days));
      setOverdueIntervalDays(String(updated.overdue_interval_days));
      setPreOverdueTemplate(updated.pre_overdue_template ?? '');
      setOverdue1Template(updated.overdue_1_template ?? '');
      setOverdue2Template(updated.overdue_2_template ?? '');
      setOverdueMoreTemplate(updated.overdue_more_template ?? '');
      setEnabledByMember({});
      setStatus('saved');
    } catch (err) {
      console.error('Failed to update reminder settings:', err);
      setStatus('idle');
      setErrorMessage(
        getTRPCErrorMessage(err, 'Unable to update reminder settings.'),
      );
    }
  }

  async function handleAutoEmailChange(checked: boolean) {
    if (saving) {
      return;
    }

    setAutoEmail(checked);
    setStatus('saving');
    setErrorMessage(null);

    try {
      const updated = await trpc.reminderSettingsUpdate.mutate({
        autoemail: checked,
        pre_overdue_days: saved.pre_overdue_days,
        overdue_interval_days: saved.overdue_interval_days,
        pre_overdue_template: saved.pre_overdue_template,
        overdue_1_template: saved.overdue_1_template,
        overdue_2_template: saved.overdue_2_template,
        overdue_more_template: saved.overdue_more_template,
      });
      setSaved(updated);
      setAutoEmail(updated.autoemail);
      setEnabledByMember({});
      const otherFieldsDirty =
        preOverdueDays !== String(updated.pre_overdue_days) ||
        overdueIntervalDays !== String(updated.overdue_interval_days) ||
        preOverdueTemplate !== (updated.pre_overdue_template ?? '') ||
        overdue1Template !== (updated.overdue_1_template ?? '') ||
        overdue2Template !== (updated.overdue_2_template ?? '') ||
        overdueMoreTemplate !== (updated.overdue_more_template ?? '');
      setStatus(otherFieldsDirty ? 'idle' : 'saved');
    } catch (err) {
      console.error('Failed to update reminder settings:', err);
      setAutoEmail(saved.autoemail);
      setStatus('idle');
      setErrorMessage(
        getTRPCErrorMessage(err, 'Unable to update reminder settings.'),
      );
    }
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    void handleSave();
  }

  return (
    <>
      {errorMessage && <p className="error">{errorMessage}</p>}

      <form onSubmit={handleSubmit}>
        <table>
          <tbody>
            <tr>
              <td>
                <label htmlFor="autoemail">Autoemail</label>
              </td>
              <td>
                <input
                  id="autoemail"
                  type="checkbox"
                  checked={autoEmail}
                  disabled={saving}
                  onChange={(event) =>
                    void handleAutoEmailChange(event.target.checked)
                  }
                />
                <button
                  type="button"
                  onClick={() => setShowMemberModal(true)}
                  style={{
                    marginLeft: '0.5em',
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    color: '#242490',
                    textDecoration: 'underline',
                    cursor: 'pointer',
                    font: 'inherit',
                  }}
                >
                  by member
                </button>
              </td>
            </tr>
            <tr>
              <td>
                <label
                  htmlFor="pre-overdue-days"
                  style={{ whiteSpace: 'nowrap' }}
                >
                  Days before sending a pre-overdue email
                </label>
              </td>
              <td>
                <input
                  id="pre-overdue-days"
                  type="number"
                  min={1}
                  required
                  style={{ width: '5em' }}
                  value={preOverdueDays}
                  disabled={saving}
                  onChange={(event) => {
                    setPreOverdueDays(event.target.value);
                    markDirty();
                  }}
                />
              </td>
            </tr>
            <tr>
              <td>
                <label
                  htmlFor="overdue-interval-days"
                  style={{ whiteSpace: 'nowrap' }}
                >
                  Interval between overdue reminders
                </label>
              </td>
              <td>
                <input
                  id="overdue-interval-days"
                  type="number"
                  min={1}
                  required
                  style={{ width: '5em' }}
                  value={overdueIntervalDays}
                  disabled={saving}
                  onChange={(event) => {
                    setOverdueIntervalDays(event.target.value);
                    markDirty();
                  }}
                />
              </td>
            </tr>
            <tr>
              <td>
                <label
                  htmlFor="pre-overdue-template"
                  style={{ whiteSpace: 'nowrap' }}
                >
                  Pre-overdue email template
                </label>
              </td>
              <td>
                <select
                  id="pre-overdue-template"
                  value={preOverdueTemplate}
                  disabled={saving}
                  required={autoEmail}
                  onChange={(event) => {
                    setPreOverdueTemplate(event.target.value);
                    markDirty();
                  }}
                >
                  <option value="">Select a template</option>
                  {selectableTemplates.map((template) => (
                    <option key={template.name} value={template.name}>
                      {template.name}
                    </option>
                  ))}
                </select>
              </td>
            </tr>
            <tr>
              <td>
                <label
                  htmlFor="overdue-1-template"
                  style={{ whiteSpace: 'nowrap' }}
                >
                  Overdue reminder 1 email template
                </label>
              </td>
              <td>
                <select
                  id="overdue-1-template"
                  value={overdue1Template}
                  disabled={saving}
                  required={autoEmail}
                  onChange={(event) => {
                    setOverdue1Template(event.target.value);
                    markDirty();
                  }}
                >
                  <option value="">Select a template</option>
                  {selectableTemplates.map((template) => (
                    <option key={template.name} value={template.name}>
                      {template.name}
                    </option>
                  ))}
                </select>
              </td>
            </tr>
            <tr>
              <td>
                <label
                  htmlFor="overdue-2-template"
                  style={{ whiteSpace: 'nowrap' }}
                >
                  Overdue reminder 2 email template
                </label>
              </td>
              <td>
                <select
                  id="overdue-2-template"
                  value={overdue2Template}
                  disabled={saving}
                  required={autoEmail}
                  onChange={(event) => {
                    setOverdue2Template(event.target.value);
                    markDirty();
                  }}
                >
                  <option value="">Select a template</option>
                  {selectableTemplates.map((template) => (
                    <option key={template.name} value={template.name}>
                      {template.name}
                    </option>
                  ))}
                </select>
              </td>
            </tr>
            <tr>
              <td>
                <label
                  htmlFor="overdue-more-template"
                  style={{ whiteSpace: 'nowrap' }}
                >
                  Overdue reminder 3+ email template
                </label>
              </td>
              <td>
                <select
                  id="overdue-more-template"
                  value={overdueMoreTemplate}
                  disabled={saving}
                  required={autoEmail}
                  onChange={(event) => {
                    setOverdueMoreTemplate(event.target.value);
                    markDirty();
                  }}
                >
                  <option value="">Select a template</option>
                  {selectableTemplates.map((template) => (
                    <option key={template.name} value={template.name}>
                      {template.name}
                    </option>
                  ))}
                </select>
              </td>
            </tr>
          </tbody>
        </table>
        <button type="submit" disabled={saving || !dirty}>
          {saving ? 'Saving...' : 'Save'}
        </button>
        {status === 'saved' && <span className="help"> Saved.</span>}
      </form>

      {showMemberModal && (
        <MemberAutoEmailModal
          onClose={() => setShowMemberModal(false)}
          enabledByMember={enabledByMember}
          onToggleMember={handleToggleMember}
        />
      )}
    </>
  );
}

type ReminderRow = {
  loan_id: string;
  title: string;
  member_name: string;
  member_email: string;
  due_at: string;
  days_until_due: number;
  notes: string | null;
  kind: 'pre_overdue' | 'overdue';
  occurrence: number;
};

function formatDaysUntilDue(days: number): string {
  if (days === 0) {
    return 'Due today';
  }
  const count = Math.abs(days);
  return `${count} day${count === 1 ? '' : 's'} ${
    days > 0 ? 'until due' : 'overdue'
  }`;
}

function RemindersTable<T extends ReminderRow>({
  reminders,
  emptyMessage,
  renderActions,
}: {
  reminders: T[];
  emptyMessage: string;
  renderActions?: (reminder: T) => ReactNode;
}) {
  const columnCount = renderActions ? 7 : 6;

  return (
    <table className="list" width="100%">
      <thead>
        <tr className="bg1">
          <th>Title</th>
          <th>Member</th>
          <th>Due Date</th>
          <th>Days Overdue / Until Due</th>
          <th>Loan Notes</th>
          <th>Reminder Type</th>
          {renderActions && <th>Actions</th>}
        </tr>
      </thead>
      <tbody>
        {reminders.map((reminder, index) => {
          const overdue = reminder.days_until_due < 0;
          const daysLabel = formatDaysUntilDue(reminder.days_until_due);

          return (
            <tr className={getListRowClass(index)} key={reminder.loan_id}>
              <td>{reminder.title}</td>
              <td>
                <a
                  className="loans-link"
                  href={`mailto:${reminder.member_email}`}
                >
                  {reminder.member_name}
                </a>
              </td>
              <td className={overdue ? 'overdue' : undefined}>
                {formatDate(reminder.due_at)}
              </td>
              <td className={overdue ? 'overdue' : undefined}>{daysLabel}</td>
              <td>{reminder.notes ?? ''}</td>
              <td>
                {reminder.kind === 'pre_overdue'
                  ? 'Pre-overdue'
                  : `Overdue #${reminder.occurrence}`}
              </td>
              {renderActions && <td>{renderActions(reminder)}</td>}
            </tr>
          );
        })}
        {reminders.length === 0 && (
          <tr className="bg2">
            <td colSpan={columnCount}>
              <p className="help">{emptyMessage}</p>
            </td>
          </tr>
        )}
      </tbody>
    </table>
  );
}

export function OverdueReminders() {
  const { data, loading, error } = useAsyncData(
    () => trpc.reminderSettingsGet.query(),
    [],
    'Failed to load reminder settings:',
  );
  const {
    data: templates,
    loading: templatesLoading,
    error: templatesError,
  } = useAsyncData(
    () => trpc.emailTemplatesGet.query(),
    [],
    'Failed to load email templates:',
  );
  const {
    data: pendingReminders,
    loading: pendingLoading,
    error: pendingError,
  } = useAsyncData(
    () => trpc.reminderListPending.query(),
    [],
    'Failed to load reminders to send:',
  );
  const {
    data: sentReminders,
    loading: sentLoading,
    error: sentError,
  } = useAsyncData(
    () => trpc.reminderListSent.query(),
    [],
    'Failed to load sent reminders:',
  );

  return (
    <>
      <h1>Overdue Reminders</h1>
      <p className="help">
        Here, you can change settings for overdue reminders, view sent
        reminders, and manage reminders that need to be sent. <br />
      </p>

      <h3> Settings </h3>
      <p className="help">
        Edit settings for overdue reminders. <br /> Checking autoemail will turn
        on automatic overdue reminder emailing for all members. <br /> Clicking
        'by member' opens a popup where you can choose to override the global
        automatic email setting for select members.
      </p>

      {loading && <p className="help">Loading settings...</p>}
      {error && <p className="error">Unable to load reminder settings.</p>}
      {templatesLoading && <p className="help">Loading email templates...</p>}
      {templatesError && (
        <p className="error">Unable to load email templates.</p>
      )}

      {data && !templatesLoading && !templatesError && (
        <ReminderSettingsForm settings={data} templates={templates ?? []} />
      )}

      <h3> Overdue Reminders To Send </h3>

      {pendingLoading && <p className="help">Loading reminders...</p>}
      {pendingError && (
        <p className="error">Unable to load reminders to send.</p>
      )}
      {!pendingLoading && !pendingError && (
        <RemindersTable
          reminders={pendingReminders ?? []}
          emptyMessage="No reminders need to be sent."
          renderActions={(reminder) =>
            reminder.automatic ? (
              <span className="help">Will send automatically today</span>
            ) : (
              <button type="button">Send</button>
            )
          }
        />
      )}

      <h3> Overdue Reminders Sent </h3>

      {sentLoading && <p className="help">Loading reminders...</p>}
      {sentError && <p className="error">Unable to load sent reminders.</p>}
      {!sentLoading && !sentError && (
        <RemindersTable
          reminders={sentReminders ?? []}
          emptyMessage="No reminders have been sent."
        />
      )}
    </>
  );
}
