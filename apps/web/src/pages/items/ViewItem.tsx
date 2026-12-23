import { Link, useLocation, useParams } from 'react-router-dom';
import { trpc } from '../../lib/trpc';
import { useAuth } from '../../auth/useAuth';
import { formatDate } from '../../lib/format';
import { useAsyncData } from '../../hooks/useAsyncData';
import { DetailTable, type DetailRow } from '../../components/DetailTable';
import { formatSeries, getStatusBadges, parseItemId } from './itemsUtils';

type ViewItemLocationState = {
  from?: 'loans';
};

export function ViewItem() {
  const { itemId } = useParams<{ itemId: string }>();
  const location = useLocation();
  const fromLoans =
    (location.state as ViewItemLocationState | null)?.from === 'loans';
  const { profile } = useAuth();

  const {
    data: item,
    loading,
    error,
  } = useAsyncData(
    async () => {
      const parsedId = parseItemId(itemId);
      if (parsedId === null) {
        return null;
      }
      return trpc.itemGet.query({ item_id: parsedId });
    },
    [itemId],
    'Failed to load item:',
  );
  const notFound = !loading && !error && item === null;

  const rows: DetailRow[] = item
    ? [
        { label: 'Title', value: item.title },
        { label: 'Author', value: item.author_name },
        {
          label: 'Series',
          value: formatSeries(item.series_name, item.series_num),
        },
        { label: 'Type', value: item.item_type },
        { label: 'Location', value: item.location },
        { label: 'ISBN', value: item.isbn ?? '' },
        { label: 'Status', value: getStatusBadges(item).join(', ') },
        { label: 'Acquire Date', value: formatDate(item.acquire_date) },
        {
          label: 'Retire Date',
          value: formatDate(item.retire_date),
          show: item.is_retired,
        },
        { label: 'Donated By', value: item.donated_by ?? '' },
        { label: 'Comments', value: item.comments ?? '' },
        { label: 'Reviews', value: item.reviews ?? '' },
      ]
    : [];

  return (
    <>
      <h1>Item Details</h1>
      <p className="help">
        <Link to={fromLoans ? '/portal/loans/search' : '/portal/items/search'}>
          &lt;= Back
        </Link>
      </p>

      {loading && <p className="help">Loading item...</p>}
      {error && <p className="error">Unable to load this item.</p>}
      {notFound && !loading && !error && (
        <p className="error">Item not found.</p>
      )}

      {!loading && !error && !notFound && item && (
        <>
          <DetailTable rows={rows} />

          <br />

          {profile?.isHead && (
            <p className="help">
              <Link to={`/portal/items/edit/${item.item_id}`}>
                Edit this item
              </Link>
            </p>
          )}
        </>
      )}
    </>
  );
}
