import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { LOAN_LENGTH_DAYS, MAX_LOAN_DUE_MONTHS } from '@library/api/constants';
import { trpc } from '../../lib/trpc';
import { getTRPCErrorMessage } from '../../lib/errors';
import { formatDate } from '../../lib/format';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useAutocomplete } from '../../hooks/useAutocomplete';
import { DetailTable, type DetailRow } from '../../components/DetailTable';
import { parseItemId, type ItemDetail } from '../items/itemsUtils';

const MEMBER_SEARCH_DEBOUNCE_MS = 250;

type MemberSuggestion = {
  member_id: string;
  name: string;
  email: string | null;
};

// Discriminated on `onLoan` - when true, the extra loan/borrower fields are
// present; when false, there's nothing else to show and the issue form
// should render instead.
type LoanStatus =
  | { onLoan: false }
  | {
      onLoan: true;
      loan_id: string;
      issued_at: string;
      due_at: string;
      notes: string | null;
      member_id: string;
      member_name: string;
      member_email: string;
      issued_by: string;
      times_renewed: number;
    };

type ActiveLoanStatus = Extract<LoanStatus, { onLoan: true }>;

// figure out where the link was clicked from
type LoanItemLocationState = {
  from?: 'returns';
};

// YYYY-MM-DD date-only value used internally and by the API
function toDateInputValue(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function parseDateValue(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function monthStart(value: string): Date {
  const date = parseDateValue(value);
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function formatDueDate(value: string): string {
  return formatDate(parseDateValue(value).toISOString());
}

// returns YYYY-MM-DD, or null if the text isn't a real DD/MM/YYYY date
function parseDueDateInput(value: string): string | null {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value.trim());
  if (!match) {
    return null;
  }

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return toDateInputValue(date);
}

function addMonths(date: Date, months: number): Date {
  const target = new Date(date.getFullYear(), date.getMonth() + months, 1);
  const lastDay = new Date(
    target.getFullYear(),
    target.getMonth() + 1,
    0,
  ).getDate();
  target.setDate(Math.min(date.getDate(), lastDay));
  return target;
}

function getDueDateBounds(): { min: string; max: string } {
  const today = new Date();
  return {
    min: toDateInputValue(today),
    max: toDateInputValue(addMonths(today, MAX_LOAN_DUE_MONTHS)),
  };
}

// Client-side default due date (today + standard loan length)
function defaultDueDate(): string {
  const date = new Date();
  date.setDate(date.getDate() + LOAN_LENGTH_DAYS);
  return formatDueDate(toDateInputValue(date));
}

function getDueDateError(
  parsed: string | null,
  bounds: { min: string; max: string },
): string | null {
  if (parsed === null) {
    return 'Enter the due date as DD/MM/YYYY.';
  }
  if (parsed < bounds.min) {
    return 'Due date cannot be in the past.';
  }
  if (parsed > bounds.max) {
    return `Due date cannot be more than ${MAX_LOAN_DUE_MONTHS} months from today.`;
  }
  return null;
}

function DueDateCalendar({
  viewMonth,
  min,
  max,
  selected,
  onMonthChange,
  onSelect,
}: {
  viewMonth: Date;
  min: string;
  max: string;
  selected: string | null;
  onMonthChange: (month: Date) => void;
  onSelect: (value: string) => void;
}) {
  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const minMonth = monthStart(min);
  const maxMonth = monthStart(max);
  const weekdays = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
  const todayValue = toDateInputValue(new Date());
  const cells: Array<string | null> = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) =>
      toDateInputValue(new Date(year, month, index + 1)),
    ),
  ];

  return (
    <div
      role="dialog"
      aria-label="Choose due date"
      style={{
        position: 'absolute',
        top: '100%',
        left: 0,
        zIndex: 20,
        marginTop: '4px',
        padding: '8px',
        width: '220px',
        background: '#fff',
        border: '1px solid #34506d',
        boxShadow: '0 2px 6px rgba(0, 0, 0, 0.25)',
        fontSize: '0.8rem',
        color: '#000011',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '6px',
        }}
      >
        <button
          type="button"
          aria-label="Previous month"
          disabled={viewMonth <= minMonth}
          onClick={() => onMonthChange(new Date(year, month - 1, 1))}
        >
          &lsaquo;
        </button>
        <strong>
          {viewMonth.toLocaleDateString('en-GB', {
            month: 'long',
            year: 'numeric',
          })}
        </strong>
        <button
          type="button"
          aria-label="Next month"
          disabled={viewMonth >= maxMonth}
          onClick={() => onMonthChange(new Date(year, month + 1, 1))}
        >
          &rsaquo;
        </button>
      </div>
      <div
        aria-hidden="true"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(7, 1fr)',
          textAlign: 'center',
          fontWeight: 'bold',
          color: '#34506d',
          marginBottom: '2px',
        }}
      >
        {weekdays.map((weekday) => (
          <div key={weekday}>{weekday}</div>
        ))}
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(7, 1fr)',
          gap: '2px',
        }}
      >
        {cells.map((cell, index) => {
          if (cell === null) {
            return <div key={`blank-${index}`} />;
          }

          const disabled = cell < min || cell > max;
          const isSelected = cell === selected;
          const isToday = cell === todayValue;

          return (
            <button
              type="button"
              key={cell}
              disabled={disabled}
              aria-label={formatDueDate(cell)}
              aria-pressed={isSelected}
              onClick={() => onSelect(cell)}
              style={{
                padding: '4px 0',
                border: isToday ? '1px solid #34506d' : '1px solid transparent',
                background: isSelected ? '#000033' : 'transparent',
                color: disabled
                  ? '#aaaaaa'
                  : isSelected
                    ? '#fbffff'
                    : 'inherit',
                cursor: disabled ? 'not-allowed' : 'pointer',
              }}
            >
              {Number(cell.slice(8))}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function DueDateField({
  id,
  value,
  bounds,
  onChange,
  onBlur,
}: {
  id: string;
  value: string;
  bounds: { min: string; max: string };
  onChange: (value: string) => void;
  onBlur: () => void;
}) {
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState(() =>
    monthStart(toDateInputValue(new Date())),
  );
  const fieldRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!calendarOpen) {
      return;
    }

    function handleMouseDown(event: MouseEvent) {
      if (!fieldRef.current?.contains(event.target as Node)) {
        setCalendarOpen(false);
      }
    }

    document.addEventListener('mousedown', handleMouseDown);
    return () => document.removeEventListener('mousedown', handleMouseDown);
  }, [calendarOpen]);

  function handleClick() {
    if (calendarOpen) {
      return;
    }

    const parsed = parseDueDateInput(value);
    setViewMonth(monthStart(parsed ?? toDateInputValue(new Date())));
    setCalendarOpen(true);
  }

  function handleBlur() {
    const parsed = parseDueDateInput(value);
    if (parsed !== null) {
      onChange(formatDueDate(parsed));
    }
    onBlur();
  }

  function handleSelect(dayValue: string) {
    onChange(formatDueDate(dayValue));
    setCalendarOpen(false);
  }

  const selected = parseDueDateInput(value);

  return (
    <div
      ref={fieldRef}
      style={{ position: 'relative', display: 'inline-block' }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          setCalendarOpen(false);
        }
      }}
    >
      <input
        id={id}
        type="text"
        value={value}
        placeholder="DD/MM/YYYY"
        maxLength={10}
        inputMode="numeric"
        autoComplete="off"
        aria-haspopup="dialog"
        aria-expanded={calendarOpen}
        onClick={handleClick}
        onBlur={handleBlur}
        onChange={(event) => onChange(event.target.value)}
        style={{ paddingRight: '22px' }}
      />
      <svg
        aria-hidden="true"
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{
          position: 'absolute',
          right: '4px',
          top: '50%',
          transform: 'translateY(-50%)',
          pointerEvents: 'none',
        }}
      >
        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
      </svg>
      {calendarOpen && (
        <DueDateCalendar
          viewMonth={viewMonth}
          min={bounds.min}
          max={bounds.max}
          selected={selected}
          onMonthChange={setViewMonth}
          onSelect={handleSelect}
        />
      )}
    </div>
  );
}

function ActiveLoanPanel({
  item,
  loan,
  fromReturns,
  onLoanChange,
}: {
  item: ItemDetail;
  loan: ActiveLoanStatus;
  fromReturns: boolean;
  onLoanChange: () => void;
}) {
  const navigate = useNavigate();

  const [returnStatus, setReturnStatus] = useState<
    'idle' | 'returning' | 'error'
  >('idle');
  const [returnErrorMessage, setReturnErrorMessage] = useState<string | null>(
    null,
  );

  const [renewStatus, setRenewStatus] = useState<'idle' | 'renewing' | 'error'>(
    'idle',
  );
  const [renewErrorMessage, setRenewErrorMessage] = useState<string | null>(
    null,
  );

  const [notes, setNotes] = useState(loan.notes ?? '');
  const [renewDueDate, setRenewDueDate] = useState(defaultDueDate);
  const [renewDueDateTouched, setRenewDueDateTouched] = useState(false);
  const renewDueDateBounds = getDueDateBounds();
  const parsedRenewDueDate = parseDueDateInput(renewDueDate);
  const renewDueDateError = getDueDateError(
    parsedRenewDueDate,
    renewDueDateBounds,
  );
  const showRenewDueDateError =
    renewDueDateTouched && renewDueDateError !== null;
  const [notesStatus, setNotesStatus] = useState<
    'idle' | 'saving' | 'saved' | 'error'
  >('idle');
  const [notesErrorMessage, setNotesErrorMessage] = useState<string | null>(
    null,
  );

  function handleNotesChange(value: string) {
    setNotes(value);
    setNotesStatus('idle');
    setNotesErrorMessage(null);
  }

  async function handleSaveNotes() {
    if (notesStatus === 'saving') {
      return;
    }

    setNotesStatus('saving');
    setNotesErrorMessage(null);

    try {
      const trimmedNotes = notes.trim();
      const savedNotes = trimmedNotes === '' ? null : trimmedNotes;
      await trpc.loanUpdateNotes.mutate({
        loan_id: loan.loan_id,
        notes: savedNotes,
      });
      setNotes(savedNotes ?? '');
      setNotesStatus('saved');
    } catch (error) {
      console.error('Failed to update loan notes:', error);
      setNotesStatus('error');
      setNotesErrorMessage(
        getTRPCErrorMessage(error, 'Unable to update loan notes.'),
      );
    }
  }

  async function handleReturn() {
    if (returnStatus === 'returning') {
      return;
    }

    setReturnStatus('returning');
    setReturnErrorMessage(null);

    try {
      await trpc.loanReturn.mutate({ loan_id: loan.loan_id });
      if (fromReturns) {
        // Reached via the Return Loans list - return there
        navigate('/portal/loans/search');
        return;
      }

      // Re-run the data-loading effect so the page flips from "on loan"
      setReturnStatus('idle');
      onLoanChange();
    } catch (error) {
      console.error('Failed to return item:', error);
      setReturnStatus('error');
      setReturnErrorMessage(
        getTRPCErrorMessage(error, 'Unable to return item.'),
      );
    }
  }

  async function handleRenew() {
    if (
      renewStatus === 'renewing' ||
      parsedRenewDueDate === null ||
      renewDueDateError !== null
    ) {
      setRenewDueDateTouched(true);
      return;
    }

    setRenewStatus('renewing');
    setRenewErrorMessage(null);

    try {
      await trpc.loanRenew.mutate({
        loan_id: loan.loan_id,
        due_at: parsedRenewDueDate,
      });
      setRenewDueDate(defaultDueDate());
      setRenewDueDateTouched(false);
      onLoanChange();
      setRenewStatus('idle');
    } catch (error) {
      console.error('Failed to renew loan:', error);
      setRenewStatus('error');
      setRenewErrorMessage(getTRPCErrorMessage(error, 'Unable to renew loan.'));
    }
  }

  const loanRows: DetailRow[] = [
    { label: 'Title', value: item.title },
    { label: 'Author', value: item.author_name },
    { label: 'Loaned By', value: loan.member_name },
    { label: 'Issued By', value: loan.issued_by },
    { label: 'Issue Date', value: formatDate(loan.issued_at) },
    { label: 'Due Date', value: formatDate(loan.due_at) },
    { label: 'Times Renewed', value: loan.times_renewed },
    {
      label: 'Notes',
      value: (
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '8px',
            }}
          >
            <textarea
              aria-label="Loan notes"
              rows={4}
              cols={60}
              value={notes}
              onChange={(event) => handleNotesChange(event.target.value)}
              disabled={notesStatus === 'saving'}
            />
            <button
              type="button"
              onClick={handleSaveNotes}
              disabled={notesStatus === 'saving'}
            >
              {notesStatus === 'saving' ? 'Saving...' : 'Save'}
            </button>
          </div>
          {notesStatus === 'saved' && <p className="info">Notes saved.</p>}
          {notesStatus === 'error' && (
            <p className="error">{notesErrorMessage}</p>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <p className="help">This item is currently on loan</p>
      {returnStatus === 'error' && (
        <p className="error">{returnErrorMessage}</p>
      )}

      <DetailTable rows={loanRows} />

      <br />

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '8px',
          marginBottom: '8px',
        }}
      >
        <label htmlFor="loan-renew-due">Renew Until:</label>
        <DueDateField
          id="loan-renew-due"
          value={renewDueDate}
          bounds={renewDueDateBounds}
          onChange={setRenewDueDate}
          onBlur={() => setRenewDueDateTouched(true)}
        />
        <button
          type="button"
          onClick={handleRenew}
          disabled={renewStatus === 'renewing' || renewDueDateError !== null}
        >
          {renewStatus === 'renewing' ? 'Renewing...' : 'Renew'}
        </button>
      </div>
      {showRenewDueDateError && <p className="error">{renewDueDateError}</p>}
      {renewStatus === 'error' && <p className="error">{renewErrorMessage}</p>}

      <button
        type="button"
        onClick={handleReturn}
        disabled={returnStatus === 'returning'}
      >
        {returnStatus === 'returning' ? 'Returning...' : 'Mark as Returned'}
      </button>
    </>
  );
}

function IssueLoanForm({
  item,
  itemId,
  onIssued,
}: {
  item: ItemDetail;
  itemId: string | undefined;
  onIssued: () => void;
}) {
  // Member autocomplete - submit button disabled until member clicked
  const [memberQuery, setMemberQuery] = useState('');
  const [memberId, setMemberId] = useState<string | null>(null);
  const {
    containerRef: memberBoxRef,
    setOpen: setSuggestionsOpen,
    visibleSuggestions,
  } = useAutocomplete<MemberSuggestion>({
    query: memberQuery,
    enabled: memberId === null,
    search: (search) => trpc.memberSearch.query({ search }),
    debounceMs: MEMBER_SEARCH_DEBOUNCE_MS,
    errorLogMessage: 'Member search failed:',
  });

  const [notes, setNotes] = useState('');
  const [dueDate, setDueDate] = useState(defaultDueDate);
  const [dueDateTouched, setDueDateTouched] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<
    'idle' | 'submitting' | 'error'
  >('idle');
  const [submitErrorMessage, setSubmitErrorMessage] = useState<string | null>(
    null,
  );

  function handleMemberInputChange(text: string) {
    setMemberQuery(text);
    // Free typing always clears any previously locked-in member - the
    // form should never submit with a stale id that no longer matches
    // what's shown in the box.
    setMemberId(null);
    setSuggestionsOpen(true);
  }

  function handleMemberPick(suggestion: MemberSuggestion) {
    setMemberId(suggestion.member_id);
    setMemberQuery(suggestion.name);
    setSuggestionsOpen(false);
  }

  const memberMissing = memberId === null;
  const showMemberError = submitAttempted && memberMissing;
  const dueDateBounds = getDueDateBounds();
  const parsedDueDate = parseDueDateInput(dueDate);
  const dueDateError = getDueDateError(parsedDueDate, dueDateBounds);
  const showDueDateError =
    (submitAttempted || dueDateTouched) && dueDateError !== null;
  const canSubmit =
    submitStatus !== 'submitting' && memberId !== null && dueDateError === null;

  async function handleSubmit(event: React.SubmitEvent) {
    event.preventDefault();
    setSubmitAttempted(true);

    if (!canSubmit || memberId === null || parsedDueDate === null) {
      return;
    }

    const parsedId = parseItemId(itemId);
    if (parsedId === null) {
      return;
    }

    setSubmitStatus('submitting');
    setSubmitErrorMessage(null);

    try {
      await trpc.loanCreate.mutate({
        item_id: parsedId,
        member_id: memberId,
        notes: notes.trim() === '' ? null : notes.trim(),
        due_at: parsedDueDate,
      });

      // Refresh page to show loan table info
      setSubmitStatus('idle');
      setSubmitAttempted(false);
      setMemberId(null);
      setMemberQuery('');
      setNotes('');
      setDueDate(defaultDueDate());
      setDueDateTouched(false);
      onIssued();
    } catch (error) {
      console.error('Failed to create loan:', error);
      setSubmitStatus('error');
      setSubmitErrorMessage(
        getTRPCErrorMessage(error, 'Unable to issue loan.'),
      );
    }
  }

  return (
    <>
      <p className="help">
        {item.title} - {item.author_name}
      </p>
      <form onSubmit={handleSubmit}>
        <table>
          <tbody>
            <tr>
              <td className="required">
                <label htmlFor="loan-member">Member</label>
              </td>
              <td>
                <div ref={memberBoxRef} style={{ position: 'relative' }}>
                  <input
                    id="loan-member"
                    type="text"
                    size={30}
                    value={memberQuery}
                    onChange={(event) =>
                      handleMemberInputChange(event.target.value)
                    }
                    onFocus={() => setSuggestionsOpen(true)}
                    placeholder="Start typing a member's name or email"
                    autoComplete="off"
                  />
                  {visibleSuggestions.length > 0 && (
                    <ul
                      style={{
                        position: 'absolute',
                        zIndex: 10,
                        margin: 0,
                        padding: '4px 0',
                        listStyle: 'none',
                        background: '#fff',
                        border: '1px solid #ccc',
                        width: '100%',
                        maxHeight: 200,
                        overflowY: 'auto',
                      }}
                    >
                      {visibleSuggestions.map((suggestion) => (
                        <li
                          key={suggestion.member_id}
                          onClick={() => handleMemberPick(suggestion)}
                          style={{
                            padding: '4px 8px',
                            cursor: 'pointer',
                          }}
                        >
                          {suggestion.name}
                          {suggestion.email ? ` (${suggestion.email})` : ''}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                {showMemberError && (
                  <p className="error">
                    Select a member from the suggestion list - new members
                    can&apos;t be created from this form.
                  </p>
                )}
              </td>
            </tr>
            <tr>
              <td>
                <label htmlFor="loan-due">Due date</label>
              </td>
              <td>
                <DueDateField
                  id="loan-due"
                  value={dueDate}
                  bounds={dueDateBounds}
                  onChange={setDueDate}
                  onBlur={() => setDueDateTouched(true)}
                />
                {showDueDateError && <p className="error">{dueDateError}</p>}
                <p className="help">
                  Loans run for {LOAN_LENGTH_DAYS} days from today by default -
                  click to change the due date. Due dates can be any day from
                  today up to {MAX_LOAN_DUE_MONTHS} months from now.
                </p>
              </td>
            </tr>
            <tr>
              <td>
                <label htmlFor="loan-notes">Notes</label>
              </td>
              <td>
                <textarea
                  id="loan-notes"
                  rows={4}
                  cols={30}
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                />
              </td>
            </tr>
            {submitStatus === 'error' && (
              <tr>
                <td />
                <td>
                  <p className="error">{submitErrorMessage}</p>
                </td>
              </tr>
            )}
            <tr>
              <td />
              <td>
                <button type="submit" disabled={!canSubmit}>
                  {submitStatus === 'submitting'
                    ? 'Issuing loan...'
                    : 'Issue loan'}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </form>
    </>
  );
}

export function LoanItem() {
  const { itemId } = useParams<{ itemId: string }>();
  const location = useLocation();

  const {
    data,
    loading,
    error: loadError,
    reload,
  } = useAsyncData(
    async () => {
      const parsedId = parseItemId(itemId);
      if (parsedId === null) {
        return null;
      }

      const [itemRecord, status] = await Promise.all([
        trpc.itemGet.query({ item_id: parsedId }),
        trpc.itemLoanStatus.query({ item_id: parsedId }),
      ]);

      if (!itemRecord) {
        return null;
      }

      return { item: itemRecord, status };
    },
    [itemId],
    'Failed to load loan page data:',
  );
  const item = data?.item ?? null;
  const loanStatus: LoanStatus | null = data?.status ?? null;
  const notFound = !loading && !loadError && data === null;

  const fromReturns =
    (location.state as LoanItemLocationState | null)?.from === 'returns';

  return (
    <>
      <h1>Loan/Return Item</h1>
      <p className="help">
        Here, you can loan items, or return/renew items if they are already
        loaned. <br />
        Loans will be due 28 days from the date of issuing by default, after
        which they will be classed as overdue/will need to be renewed <br />
        If someone knows they cannot give something back within 28 days, you can
        set a more specific due date by editing the box.
      </p>
      <p className="help">
        {fromReturns ? (
          <Link to="/portal/loans/search">&lt;= Back to loans search</Link>
        ) : (
          <Link to="/portal/items/search">&lt;= Back to item search</Link>
        )}
      </p>

      {loading && <p className="help">Loading item...</p>}
      {loadError && <p className="error">Unable to load this item.</p>}
      {notFound && !loading && !loadError && (
        <p className="error">Item not found.</p>
      )}

      {!loading &&
        !loadError &&
        !notFound &&
        item &&
        loanStatus &&
        (loanStatus.onLoan ? (
          <ActiveLoanPanel
            item={item}
            loan={loanStatus}
            fromReturns={fromReturns}
            onLoanChange={reload}
          />
        ) : (
          <IssueLoanForm item={item} itemId={itemId} onIssued={reload} />
        ))}
    </>
  );
}
