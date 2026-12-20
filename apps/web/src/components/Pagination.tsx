type PaginationProps = {
  page: number;
  total: number;
  pageSize: number;
  itemLabel: string;
  loading: boolean;
  onPageChange: (page: number) => void;
};

function scrollToTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

export function Pagination({
  page,
  total,
  pageSize,
  itemLabel,
  loading,
  onPageChange,
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  if (totalPages <= 1) {
    return null;
  }

  function goToPage(nextPage: number) {
    onPageChange(nextPage);
    scrollToTop();
  }

  return (
    <p className="help">
      <button
        type="button"
        disabled={page <= 1 || loading}
        onClick={() => goToPage(Math.max(1, page - 1))}
      >
        Previous
      </button>{' '}
      Page {page} of {totalPages} ({total} {itemLabel}){' '}
      <button
        type="button"
        disabled={page >= totalPages || loading}
        onClick={() => goToPage(Math.min(totalPages, page + 1))}
      >
        Next
      </button>
    </p>
  );
}
