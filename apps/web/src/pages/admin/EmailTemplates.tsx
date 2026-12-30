import { useState, type SubmitEvent } from 'react';
import { trpc } from '../../lib/trpc';
import { getTRPCErrorMessage } from '../../lib/errors';
import { useAsyncData } from '../../hooks/useAsyncData';

type EmailTemplate = {
  name: string;
  title: string;
  template: string;
};

function EmailTemplateEditor({ template }: { template: EmailTemplate }) {
  const [saved, setSaved] = useState(template);
  const [title, setTitle] = useState(template.title);
  const [body, setBody] = useState(template.template);
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const saving = status === 'saving';
  const dirty = title !== saved.title || body !== saved.template;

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
      <button type="submit" disabled={saving || !dirty}>
        {saving ? 'Saving...' : 'Save'}
      </button>
      {status === 'saved' && <span className="help"> Saved.</span>}
      {errorMessage && <p className="error">{errorMessage}</p>}
    </form>
  );
}

export function EmailTemplates() {
  const { data, loading, error } = useAsyncData(
    () => trpc.emailTemplatesGet.query(),
    [],
    'Failed to load email templates:',
  );

  return (
    <>
      <h1>Email Templates</h1>
      <p className="help">Here, you can view and edit email templates.</p>

      {loading && <p className="help">Loading email templates...</p>}
      {error && <p className="error">Unable to load email templates.</p>}

      {!loading && !error && data && data.length === 0 && (
        <p className="help">No email templates found.</p>
      )}

      {!loading &&
        !error &&
        data?.map((template) => (
          <EmailTemplateEditor key={template.name} template={template} />
        ))}
    </>
  );
}
