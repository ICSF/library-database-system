import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { trpc } from '../../lib/trpc';
import { getTRPCErrorMessage } from '../../lib/errors';
import { formatDate } from '../../lib/format';
import { useAsyncData } from '../../hooks/useAsyncData';
import { ItemForm } from './ItemForm';
import {
  itemToFormValues,
  parseItemId,
  toItemInput,
  type ItemFormValues,
} from './itemsUtils';
import { useItemFormOptions } from './useItemFormOptions';

type EditItemData = {
  item: ItemFormValues;
  acquireDate: string | null;
  retireDate: string | null;
};

export function EditItem() {
  const { itemId } = useParams<{ itemId: string }>();
  const {
    mediaTypeOptions,
    locationOptions,
    loading: optionsLoading,
    error: optionsError,
  } = useItemFormOptions();

  const [formVersion, setFormVersion] = useState(0);

  const {
    data: itemRecord,
    loading: itemLoading,
    error: itemLoadError,
    setData: setItemRecord,
  } = useAsyncData(
    async (): Promise<EditItemData | null> => {
      const parsedId = parseItemId(itemId);
      if (parsedId === null) {
        return null;
      }
      const record = await trpc.itemGet.query({ item_id: parsedId });
      if (!record) {
        return null;
      }
      return {
        item: itemToFormValues(record),
        acquireDate: record.acquire_date,
        retireDate: record.retire_date,
      };
    },
    [itemId],
    'Failed to load item:',
  );
  const loading = itemLoading || optionsLoading;
  const loadError = itemLoadError || optionsError;
  const notFound = !itemLoading && !itemLoadError && itemRecord === null;
  const item = itemRecord?.item ?? null;

  const [saveStatus, setSaveStatus] = useState<
    'idle' | 'saving' | 'success' | 'error'
  >('idle');
  const [saveErrorMessage, setSaveErrorMessage] = useState<string | null>(null);

  async function handleSave(values: ItemFormValues) {
    const parsedId = parseItemId(itemId);
    if (parsedId === null) {
      setSaveStatus('error');
      return false;
    }

    setSaveStatus('saving');
    setSaveErrorMessage(null);

    try {
      const result = await trpc.itemUpdate.mutate({
        item_id: parsedId,
        ...toItemInput(values),
        is_damaged: values.is_damaged,
        is_awol: values.is_awol,
        is_retired: values.is_retired,
      });

      // Re-sync from the server response (author_id may now be populated
      // from a find-or-create, retire_date may have just been set/cleared)
      // and remount the form via formVersion so it shows the saved state
      // rather than stale local values.
      setItemRecord({
        item: itemToFormValues(result),
        acquireDate: result.acquire_date,
        retireDate: result.retire_date,
      });
      setFormVersion((version) => version + 1);
      setSaveStatus('success');
      return true;
    } catch (error) {
      console.error('Failed to update item:', error);
      setSaveStatus('error');
      setSaveErrorMessage(getTRPCErrorMessage(error, 'Unable to update item.'));
      return false;
    }
  }

  return (
    <>
      <h1>Edit Item</h1>
      <p className="help">
        Here, you can edit item details. <br />
        To add an author, type the author's name in the format 'Lastname,
        Firstname'.
        <br />
        If the author already exists, their name should appear as you type, in
        which case you can click them. <br />
        If the author does not exist, just type in the name and save it :)
      </p>

      {loading && <p className="help">Loading item...</p>}
      {loadError && <p className="error">Unable to load this item.</p>}
      {notFound && !loading && !loadError && (
        <p className="error">Item not found.</p>
      )}
      {saveStatus === 'success' && (
        <p className="info">Item updated successfully.</p>
      )}
      {saveStatus === 'error' && <p className="error">{saveErrorMessage}</p>}

      {!loading && !loadError && !notFound && item && (
        <ItemForm
          key={formVersion}
          mode="edit"
          initialValues={item}
          mediaTypes={mediaTypeOptions}
          locations={locationOptions}
          acquireDateDisplay={formatDate(itemRecord?.acquireDate ?? null)}
          retireDateDisplay={formatDate(itemRecord?.retireDate ?? null)}
          onSubmit={handleSave}
          submitLabel={
            saveStatus === 'saving' ? 'Saving changes...' : 'Save changes'
          }
          submitting={saveStatus === 'saving'}
        />
      )}

      <p>
        <Link to={`/portal/items/view/${itemId}`}>Cancel</Link>
      </p>
    </>
  );
}
