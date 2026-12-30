import { useState, type SubmitEvent } from 'react';
import { trpc } from '../../lib/trpc';
import { getTRPCErrorMessage } from '../../lib/errors';
import { useAsyncData } from '../../hooks/useAsyncData';

type EmailTemplate = {
  name: string;
  title: string;
  template: string;
};

type TemplateAssignments = {
  pre_overdue_template: string | null;
  overdue_1_template: string | null;
  overdue_2_template: string | null;
  overdue_more_template: string | null;
};

type TemplateAssignmentField = keyof TemplateAssignments;

const TEMPLATE_ASSIGNMENT_OPTIONS: Array<{
  field: TemplateAssignmentField;
  label: string;
}> = [
  { field: 'pre_overdue_template', label: 'Pre-overdue' },
  { field: 'overdue_1_template', label: 'Overdue 1' },
  { field: 'overdue_2_template', label: 'Overdue 2' },
  { field: 'overdue_more_template', label: 'Overdue 3+' },
];

function EmailTemplateEditor({
  template,
  assignments,
  assignmentsSaving,
  onAssignmentChange,
}: {
  template: EmailTemplate;
  assignments: TemplateAssignments;
  assignmentsSaving: boolean;
  onAssignmentChange: (
    field: TemplateAssignmentField,
    templateName: string,
  ) => void;
}) {
  const [saved, setSaved] = useState(template);
  const [title, setTitle] = useState(template.title);
  const [body, setBody] = useState(template.template);
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const saving = status === 'saving';
  const templateDirty = title !== saved.title || body !== saved.template;
  const dirty = templateDirty;

  function markDirty() {
    setStatus('idle');
    setErrorMessage(null);
  }

  async function handleSave() {
    if (saving) {
      return;
    }

    setStatus('saving');
    setErrorMessage(null);

    try {
      const updated = await trpc.emailTemplatesUpdate.mutate({
        name: template.name,
        title,
        template: body,
      });
      setSaved(updated);
      setTitle(updated.title);
      setBody(updated.template);
      setStatus('saved');
    } catch (err) {
      console.error('Failed to update email template:', err);
      setStatus('idle');
      setErrorMessage(
        getTRPCErrorMessage(err, 'Unable to update email template.'),
      );
    }
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    void handleSave();
  }

  return (
    <form onSubmit={handleSubmit}>
      <table style={{ width: '100%' }}>
        <tbody>
          <tr>
            <td style={{ whiteSpace: 'nowrap' }}>
              <label htmlFor={`template-title-${template.name}`}>
                {template.name}
              </label>
            </td>
            <td style={{ width: '100%' }}>
              <input
                id={`template-title-${template.name}`}
                name={`${template.name}_title`}
                type="text"
                value={title}
                disabled={saving}
                style={{ width: '100%', boxSizing: 'border-box' }}
                onChange={(event) => {
                  setTitle(event.target.value);
                  markDirty();
                }}
              />
            </td>
          </tr>
          <tr>
            <td style={{ whiteSpace: 'nowrap' }}>
              <label htmlFor={`template-${template.name}`}>Email Body</label>
            </td>
            <td style={{ width: '100%' }}>
              <textarea
                id={`template-${template.name}`}
                name={template.name}
                rows={10}
                value={body}
                disabled={saving}
                style={{ width: '100%', boxSizing: 'border-box' }}
                onChange={(event) => {
                  setBody(event.target.value);
                  markDirty();
                }}
              />
            </td>
          </tr>
        </tbody>
      </table>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        {template.name !== 'signature' && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              flexWrap: 'wrap',
            }}
          >
            {TEMPLATE_ASSIGNMENT_OPTIONS.map(({ field, label }) => (
              <label key={field} style={{ whiteSpace: 'nowrap' }}>
                <input
                  type="radio"
                  name={field}
                  value={template.name}
                  checked={assignments[field] === template.name}
                  disabled={saving || assignmentsSaving}
                  onChange={() => onAssignmentChange(field, template.name)}
                />{' '}
                {label}
              </label>
            ))}
          </div>
        )}
        <button type="submit" disabled={saving || !dirty}>
          {saving ? 'Saving...' : 'Save'}
        </button>
        {status === 'saved' && <span className="help"> Saved.</span>}
      </div>
      {errorMessage && <p className="error">{errorMessage}</p>}
    </form>
  );
}

function AddEmailTemplateForm({ onAdded }: { onAdded: () => void }) {
  const [name, setName] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [status, setStatus] = useState<'idle' | 'saving' | 'added'>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const saving = status === 'saving';
  const hasRequiredValues =
    name.trim() !== '' && title.trim() !== '' && body.trim() !== '';

  function markDirty() {
    setStatus('idle');
    setErrorMessage(null);
  }

  async function handleSave() {
    if (saving) {
      return;
    }

    setStatus('saving');
    setErrorMessage(null);

    try {
      await trpc.emailTemplateAdd.mutate({
        name,
        title,
        template: body,
      });
      setName('');
      setTitle('');
      setBody('');
      setStatus('added');
      onAdded();
    } catch (err) {
      console.error('Failed to add email template:', err);
      setStatus('idle');
      setErrorMessage(
        getTRPCErrorMessage(err, 'Unable to add email template.'),
      );
    }
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    void handleSave();
  }

  return (
    <form onSubmit={handleSubmit}>
      <table style={{ width: '100%' }}>
        <tbody>
          <tr>
            <td style={{ whiteSpace: 'nowrap' }}>
              <label htmlFor="add-template-name">Name</label>
            </td>
            <td style={{ width: '100%' }}>
              <input
                id="add-template-name"
                name="name"
                type="text"
                value={name}
                disabled={saving}
                required
                style={{ width: '100%', boxSizing: 'border-box' }}
                onChange={(event) => {
                  setName(event.target.value);
                  markDirty();
                }}
              />
            </td>
          </tr>
          <tr>
            <td style={{ whiteSpace: 'nowrap' }}>
              <label htmlFor="add-template-title">Title</label>
            </td>
            <td style={{ width: '100%' }}>
              <input
                id="add-template-title"
                name="title"
                type="text"
                value={title}
                disabled={saving}
                required
                style={{ width: '100%', boxSizing: 'border-box' }}
                onChange={(event) => {
                  setTitle(event.target.value);
                  markDirty();
                }}
              />
            </td>
          </tr>
          <tr>
            <td style={{ whiteSpace: 'nowrap' }}>
              <label htmlFor="add-template-body">Email Body</label>
            </td>
            <td style={{ width: '100%' }}>
              <textarea
                id="add-template-body"
                name="template"
                rows={10}
                value={body}
                disabled={saving}
                required
                style={{ width: '100%', boxSizing: 'border-box' }}
                onChange={(event) => {
                  setBody(event.target.value);
                  markDirty();
                }}
              />
            </td>
          </tr>
        </tbody>
      </table>
      <button type="submit" disabled={saving || !hasRequiredValues}>
        {saving ? 'Adding...' : 'Add Template'}
      </button>
      {status === 'added' && <span className="help"> Template added.</span>}
      {errorMessage && <p className="error">{errorMessage}</p>}
    </form>
  );
}

function EmailTemplateList({
  templates,
  settings,
}: {
  templates: EmailTemplate[];
  settings: TemplateAssignments;
}) {
  const [assignments, setAssignments] = useState<TemplateAssignments>(() => ({
    pre_overdue_template: settings.pre_overdue_template,
    overdue_1_template: settings.overdue_1_template,
    overdue_2_template: settings.overdue_2_template,
    overdue_more_template: settings.overdue_more_template,
  }));
  const [assignmentsSaving, setAssignmentsSaving] = useState(false);
  const [assignmentsError, setAssignmentsError] = useState<string | null>(
    null,
  );

  async function handleAssignmentChange(
    field: TemplateAssignmentField,
    templateName: string,
  ) {
    if (assignmentsSaving) {
      return;
    }

    const previousAssignments = assignments;
    const nextAssignments: TemplateAssignments = {
      ...assignments,
      [field]: templateName,
    };

    setAssignments(nextAssignments);
    setAssignmentsSaving(true);
    setAssignmentsError(null);

    try {
      const updated = await trpc.reminderTemplateAssignmentsUpdate.mutate(
        nextAssignments,
      );
      setAssignments({
        pre_overdue_template: updated.pre_overdue_template,
        overdue_1_template: updated.overdue_1_template,
        overdue_2_template: updated.overdue_2_template,
        overdue_more_template: updated.overdue_more_template,
      });
    } catch (err) {
      console.error('Failed to update reminder template assignments:', err);
      setAssignments(previousAssignments);
      setAssignmentsError(
        getTRPCErrorMessage(
          err,
          'Unable to update reminder template assignments.',
        ),
      );
    } finally {
      setAssignmentsSaving(false);
    }
  }

  const orderedTemplates = [...templates].sort((a, b) => {
    const aIsSignature = a.name === 'signature';
    const bIsSignature = b.name === 'signature';
    if (aIsSignature !== bIsSignature) {
      return aIsSignature ? -1 : 1;
    }
    return a.name.localeCompare(b.name);
  });

  return (
    <>
      {assignmentsError && <p className="error">{assignmentsError}</p>}

      {orderedTemplates.map((template) => (
        <EmailTemplateEditor
          key={template.name}
          template={template}
          assignments={assignments}
          assignmentsSaving={assignmentsSaving}
          onAssignmentChange={handleAssignmentChange}
        />
      ))}
    </>
  );
}

export function EmailTemplates() {
  const { data, loading, error, reload } = useAsyncData(
    () => trpc.emailTemplatesGet.query(),
    [],
    'Failed to load email templates:',
  );
  const {
    data: settings,
    loading: settingsLoading,
    error: settingsError,
  } = useAsyncData(
    () => trpc.reminderSettingsGet.query(),
    [],
    'Failed to load reminder settings:',
  );

  return (
    <>
      <h1>Email Templates</h1>
      <p className="help">Here, you can view, edit and add email templates.</p>

      {loading && <p className="help">Loading email templates...</p>}
      {error && <p className="error">Unable to load email templates.</p>}
      {settingsLoading && <p className="help">Loading reminder settings...</p>}
      {settingsError && (
        <p className="error">Unable to load reminder settings.</p>
      )}

      <h3>View Templates</h3>

      {!loading && !error && data && data.length === 0 && (
        <p className="help">No email templates found.</p>
      )}

      {!loading &&
        !error &&
        !settingsLoading &&
        !settingsError &&
        data &&
        settings && <EmailTemplateList templates={data} settings={settings} />}

      <h3>Add Template</h3>
      <AddEmailTemplateForm onAdded={reload} />
    </>
  );
}
