import { useState } from 'react';
import { Link } from 'react-router-dom';
import { trpc } from '../../lib/TRPC';
import { getTRPCErrorMessage } from '../../lib/errors';
import { ItemForm } from './ItemForm';
import {
  EMPTY_ITEM_FORM_VALUES,
  toItemInput,
  type ItemFormValues,
} from './ItemsUtils';
import { useItemFormOptions } from './useItemFormOptions';

export function AddItem() {
  const {
    mediaTypeOptions,
    locationOptions,
    loading,
    error: loadError,
  } = useItemFormOptions();
  const [formVersion, setFormVersion] = useState(0);

  const [saveStatus, setSaveStatus] = useState<
    'idle' | 'saving' | 'success' | 'error'
  >('idle');
  const [saveErrorMessage, setSaveErrorMessage] = useState<string | null>(null);

  async function handleCreate(values: ItemFormValues) {
    setSaveStatus('saving');
    setSaveErrorMessage(null);

    try {
      await trpc.itemCreate.mutate(toItemInput(values));

      setSaveStatus('success');
      setFormVersion((version) => version + 1);
      return true;
    } catch (error) {
      console.error('Failed to create item:', error);
      setSaveStatus('error');
      setSaveErrorMessage(getTRPCErrorMessage(error, 'Unable to create item.'));
      return false;
    }
  }

  return (
    <>
      <h1>Add Item</h1>
      <p className="help">
        Here, you can add a new item to the catalogue. <br />
        New items start out Borrowable, with today's date recorded as the
        acquire date. <br />
        To add an author, type the author's name in the format 'Lastname,
        Firstname'.
        <br />
        If the author already exists, their name should appear as you type, in
        which case you can click them. <br />
        If the author does not exist, just type in the name and save it :)
      </p>

      {loading && <p className="help">Loading form...</p>}
      {loadError && <p className="error">Unable to load form data.</p>}
      {saveStatus === 'error' && <p className="error">{saveErrorMessage}</p>}
      {saveStatus === 'success' && (
        <p className="info">Item added successfully.</p>
      )}

      {!loading && !loadError && (
        <ItemForm
          key={formVersion}
          mode="add"
          initialValues={EMPTY_ITEM_FORM_VALUES}
          mediaTypes={mediaTypeOptions}
          locations={locationOptions}
          onSubmit={handleCreate}
          submitLabel={saveStatus === 'saving' ? 'Adding item...' : 'Add item'}
          submitting={saveStatus === 'saving'}
        />
      )}

      <p>
        <Link to="/portal/items/search">Cancel</Link>
      </p>
    </>
  );
}
