import { useCallback, useEffect, useRef, useState } from 'react';

// One page at a time from the server. Search and filters go along, so they cover every row, not just this page.
export const usePagedList = (fetchPage, filters = {}, pageSize = 25) => {
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [paginator, setPaginator] = useState(null);
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);
  const key = JSON.stringify([filters, pageSize]);
  const [lastKey, setLastKey] = useState(key);
  const fetchRef = useRef(fetchPage);
  fetchRef.current = fetchPage;

  if (key !== lastKey) {
    setLastKey(key);
    setPage(1);
  }

  useEffect(() => {
    let active = true;
    setLoading(true);
    // Short delay so typing in a search box sends one request, not one per letter.
    const timer = setTimeout(async () => {
      try {
        const response = await fetchRef.current({ ...JSON.parse(key)[0], page, limit: pageSize });
        if (!active) return;
        const data = response?.data || response;
        setRows(data?.results || []);
        setPaginator(data?.paginator || null);
        // Deleting the last row of the last page must not leave an empty screen.
        if (data?.paginator && page > data.paginator.last_page) setPage(data.paginator.last_page);
      } catch (error) {
        console.error('List fetch failed:', error);
      } finally {
        if (active) setLoading(false);
      }
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [key, page, pageSize, version]);

  const reload = useCallback(() => setVersion((value) => value + 1), []);

  return { rows, setRows, paginator, page, setPage, loading, reload };
};

const Pager = ({ paginator, page, setPage }) => {
  if (!paginator || paginator.total === 0) return null;
  const from = (paginator.current_page - 1) * paginator.per_page + 1;
  const to = Math.min(paginator.total, from + paginator.per_page - 1);
  const button = 'rounded border border-gray-200 px-3 py-1.5 text-sm font-bold text-gray-600 disabled:text-gray-300';

  return (
    <div className="flex items-center justify-between border-t border-gray-100 px-4 py-3 text-xs text-gray-500">
      <span>Showing {from} to {to} of {paginator.total} entries</span>
      <div className="flex items-center gap-2">
        <button type="button" className={button} disabled={page <= 1} onClick={() => setPage(page - 1)}>Prev</button>
        <span>Page {page} of {paginator.last_page}</span>
        <button type="button" className={button} disabled={page >= paginator.last_page} onClick={() => setPage(page + 1)}>Next</button>
      </div>
    </div>
  );
};

export default Pager;
