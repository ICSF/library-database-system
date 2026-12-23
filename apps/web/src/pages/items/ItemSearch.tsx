import { Link } from 'react-router-dom';
import { DEFAULT_PAGE_SIZE } from '@library/api/constants';
import { trpc } from '../../lib/trpc';
import { useAuth } from '../../auth/useAuth';
import { useAsyncData } from '../../hooks/useAsyncData';
import { usePagedSearch } from '../../hooks/usePagedSearch';
import { getListRowClass } from '../../lib/listRows';
import { Pagination } from '../../components/Pagination';
import { formatSeries, getStatusBadges } from './itemsUtils';

// paginate the query so as to not overload the page with too much data - becomes rlly slow
const SEARCH_DEBOUNCE_MS = 300;

export function ItemSearch() {
  const { profile } = useAuth();
  const { searchInput, setSearchInput, search, page, setPage } =
    usePagedSearch(SEARCH_DEBOUNCE_MS);
  const { data, loading, error } = useAsyncData(
    () =>
      trpc.itemList.query({
        search,
        page,
        pageSize: DEFAULT_PAGE_SIZE,
      }),
    [search, page],
    'Failed to load items:',
  );
  const items = data?.items ?? [];
  const total = data?.total ?? 0;

  return (
    <>
      <h1>Items</h1>
      <p className="help">
        Here, you can search for specific items.
        <br />
        The status of an item is shown as one or more badges: Borrowable,
        Damaged, AWOL, and/or Retired.
        <br />
        Click 'View' to see full item details. <br />
        Click 'Loan' to manage item loans (issue, return, renew) <br />
        If you are Head Librarian, you can click 'Edit' to edit item details
      </p>

      <form>
        <table>
          <tbody>
            <tr>
              <td>
                <label htmlFor="item-search">Search</label>
              </td>
              <td>
                <input
                  id="item-search"
                  type="search"
                  size={25}
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Title, author, series, or ISBN"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </form>
      <br />

      {loading && <p className="help">Loading items...</p>}
      {error && <p className="error">Unable to load items.</p>}

      <table className="list" width="100%">
        <thead>
          <tr className="bg1">
            <th>Title</th>
            <th>Author</th>
            <th>Series</th>
            <th>Type</th>
            <th>Location</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, index) => (
            <tr className={getListRowClass(index)} key={item.item_id}>
              <td>{item.title}</td>
              <td>{item.author_name}</td>
              <td>{formatSeries(item.series_name, item.series_num)}</td>
              <td>{item.item_type}</td>
              <td>{item.location}</td>
              <td>{getStatusBadges(item).join(', ')}</td>
              <td>
                <>
                  <Link to={`/portal/items/view/${item.item_id}`}>View</Link>{' '}
                  {item.is_borrowable ? (
                    <>
                      <br />
                      <Link to={`/portal/items/loan/${item.item_id}`}>
                        Loan
                      </Link>
                    </>
                  ) : (
                    ''
                  )}
                </>
                {profile?.isHead ? (
                  <>
                    <br />
                    <Link to={`/portal/items/edit/${item.item_id}`}>Edit</Link>
                  </>
                ) : (
                  ''
                )}
              </td>
            </tr>
          ))}
          {!loading && items.length === 0 && (
            <tr className="bg2">
              <td colSpan={7}>
                <p className="help">No items match the current filters.</p>
              </td>
            </tr>
          )}
        </tbody>
      </table>

      <Pagination
        page={page}
        total={total}
        pageSize={DEFAULT_PAGE_SIZE}
        itemLabel="items"
        loading={loading}
        onPageChange={setPage}
      />
    </>
  );
}
