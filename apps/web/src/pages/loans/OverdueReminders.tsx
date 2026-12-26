import { useState, type SubmitEvent } from 'react';
import { trpc } from '../../lib/trpc';
import { getTRPCErrorMessage } from '../../lib/errors';
import { getListRowClass } from '../../lib/listRows';
import { useAsyncData } from '../../hooks/useAsyncData';

type ReminderSettings = {
  autoemail: boolean;
  pre_overdue_days: number;
  overdue_interval_days: number;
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

function ReminderSettingsForm({ settings }: { settings: ReminderSettings }) {
  const [saved, setSaved] = useState(settings);
  const [autoEmail, setAutoEmail] = useState(settings.autoemail);
  const [showMemberModal, setShowMemberModal] = useState(false);
  const [enabledByMember, setEnabledByMember] = useState<
    Record<string, boolean>
  >({});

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
  const [preOverdueDays, setPreOverdueDays] = useState(
    String(settings.pre_overdue_days),
  );
  const [overdueIntervalDays, setOverdueIntervalDays] = useState(
    String(settings.overdue_interval_days),
  );
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const saving = status === 'saving';
  const dirty =
    autoEmail !== saved.autoemail ||
    preOverdueDays !== String(saved.pre_overdue_days) ||
    overdueIntervalDays !== String(saved.overdue_interval_days) ||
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

    setStatus('saving');
    setErrorMessage(null);

    try {
      const updated = await trpc.reminderSettingsUpdate.mutate({
        autoemail: autoEmail,
        pre_overdue_days: parsedPreOverdueDays,
        overdue_interval_days: parsedOverdueIntervalDays,
        members: Object.entries(enabledByMember).map(
          ([member_id, autoemail]) => ({ member_id, autoemail }),
        ),
      });
      setSaved(updated);
      setAutoEmail(updated.autoemail);
      setPreOverdueDays(String(updated.pre_overdue_days));
      setOverdueIntervalDays(String(updated.overdue_interval_days));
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
      });
      setSaved(updated);
      setAutoEmail(updated.autoemail);
      setEnabledByMember({});
      const numbersDirty =
        preOverdueDays !== String(updated.pre_overdue_days) ||
        overdueIntervalDays !== String(updated.overdue_interval_days);
      setStatus(numbersDirty ? 'idle' : 'saved');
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

export function OverdueReminders() {
  const { data, loading, error } = useAsyncData(
    () => trpc.reminderSettingsGet.query(),
    [],
    'Failed to load reminder settings:',
  );

  return (
    <>
      <h1>Overdue Reminders</h1>
      <p className="help">
        Here, you can change settings for overdue reminders, view sent
        reminders, and manage reminders that need to be sent. <br />
      </p>

      <h3> Settings </h3>
      <p className='help'>
        Edit settings for overdue reminders. <br /> Checking autoemail will turn on
        automatic overdue reminder emailing for all members. <br/> Clicking 'by member' 
        opens a popup where you can choose to override the global automatic email 
        setting for select members.
      </p>

      {loading && <p className="help">Loading settings...</p>}
      {error && <p className="error">Unable to load reminder settings.</p>}

      {data && <ReminderSettingsForm settings={data} />}

      <h3> Overdue Reminders Sent </h3>

      <h3> Overdue Reminders To Send </h3>
    </>
  );
}
