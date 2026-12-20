import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { trpc } from '../../lib/TRPC';
import { getTRPCErrorMessage } from '../../lib/errors';
import { ItemForm } from './ItemForm';
import {
  formatDate,
  itemToFormValues,
  toItemInput,
  type DropdownOption,
  type ItemFormValues,
} from './ItemsUtils';

export function EditItem() {
  const { itemId } = useParams<{ itemId: string }>();

  const [item, setItem] = useState<ItemFormValues | null>(null);
  const [acquireDate, setAcquireDate] = useState<string | null>(null);
  const [retireDate, setRetireDate] = useState<string | null>(null);
  const [mediaTypes, setMediaTypes] = useState<DropdownOption[]>([]);
  const [locations, setLocations] = useState<DropdownOption[]>([]);
  const [formVersion, setFormVersion] = useState(0);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [saveStatus, setSaveStatus] = useState<
    'idle' | 'saving' | 'success' | 'error'
  >('idle');
  const [saveErrorMessage, setSaveErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let isCurrent = true;

    async function loadData() {
      setLoading(true);
      setLoadError(false);
      setNotFound(false);

      const parsedId = Number(itemId);
      if (!itemId || Number.isNaN(parsedId)) {
        if (isCurrent) {
          setNotFound(true);
          setLoading(false);
        }
        return;
      }

      try {
        const [record, types, locs] = await Promise.all([
          trpc.itemGet.query({ item_id: parsedId }),
          trpc.mediaTypeList.query(),
          trpc.locationList.query(),
        ]);

        if (!isCurrent) {
          return;
        }

        if (!record) {
          setNotFound(true);
          return;
        }

        setMediaTypes(types);
        setLocations(locs);
        setAcquireDate(record.acquire_date);
        setRetireDate(record.retire_date);
        setItem(itemToFormValues(record));
      } catch (error) {
        console.error('Failed to load item:', error);
        if (isCurrent) {
          setLoadError(true);
        }
      } finally {
        if (isCurrent) {
          setLoading(false);
        }
      }
    }

    void loadData();

    return () => {
      isCurrent = false;
    };
  }, [itemId]);

  async function handleSave(values: ItemFormValues) {
    const parsedId = Number(itemId);
    if (!itemId || Number.isNaN(parsedId)) {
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
      setAcquireDate(result.acquire_date);
      setRetireDate(result.retire_date);
      setItem(itemToFormValues(result));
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
          mediaTypes={mediaTypes}
          locations={locations}
          acquireDateDisplay={formatDate(acquireDate)}
          retireDateDisplay={formatDate(retireDate)}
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
