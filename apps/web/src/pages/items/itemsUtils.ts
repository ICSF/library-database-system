/* Shared types and helpers for item pages */

export function parseItemId(itemId: string | undefined): number | null {
  if (!itemId) {
    return null;
  }

  const parsed = Number(itemId);
  return Number.isNaN(parsed) ? null : parsed;
}

export type DropdownOption = {
  id: number;
  name: string;
};

export type ItemFormValues = {
  title: string;
  // author_id is chosen from the autocomplete suggestion list. author_name is always the
  // text currently shown in the input. If the user types a name without picking a suggestion,
  // author_id is cleared back to null and the backend does a find-or-create by name on save (see itemUpdate).
  author_id: number | null;
  author_name: string;
  series_name: string;
  series_num: string;
  type_id: number | null;
  location_id: number | null;
  isbn: string;
  // the flags are only editable in edit mode
  is_damaged: boolean;
  is_awol: boolean;
  is_retired: boolean;
  donated_by: string;
  comments: string;
  reviews: string;
};

export const EMPTY_ITEM_FORM_VALUES: ItemFormValues = {
  title: '',
  author_id: null,
  author_name: '',
  series_name: '',
  series_num: '',
  type_id: null,
  location_id: null,
  isbn: '',
  is_damaged: false,
  is_awol: false,
  is_retired: false,
  donated_by: '',
  comments: '',
  reviews: '',
};

export type ItemStatusFlags = {
  is_borrowable: boolean;
  is_damaged: boolean;
  is_awol: boolean;
  is_retired: boolean;
};

// fields returned by the itemList API call - item overview
export type ItemSummary = ItemStatusFlags & {
  item_id: number;
  title: string;
  author_name: string;
  series_name: string | null;
  series_num: string | null;
  item_type: string;
  location: string;
  isbn: string | null;
};

// fields returned by itemGet API call
export type ItemDetail = ItemSummary & {
  author_id: number;
  type_id: number;
  location_id: number;
  comments: string | null;
  reviews: string | null;
  retire_date: string | null;
  acquire_date: string | null;
  donated_by: string | null;
};

type ItemFormSource = Pick<
  ItemDetail,
  | 'title'
  | 'author_id'
  | 'author_name'
  | 'series_name'
  | 'series_num'
  | 'type_id'
  | 'location_id'
  | 'isbn'
  | 'is_damaged'
  | 'is_awol'
  | 'is_retired'
  | 'donated_by'
  | 'comments'
  | 'reviews'
>;

export function itemToFormValues(item: ItemFormSource): ItemFormValues {
  return {
    title: item.title,
    author_id: item.author_id,
    author_name: item.author_name,
    series_name: item.series_name ?? '',
    series_num: item.series_num ?? '',
    type_id: item.type_id,
    location_id: item.location_id,
    isbn: item.isbn ?? '',
    is_damaged: item.is_damaged,
    is_awol: item.is_awol,
    is_retired: item.is_retired,
    donated_by: item.donated_by ?? '',
    comments: item.comments ?? '',
    reviews: item.reviews ?? '',
  };
}

export function toItemInput(values: ItemFormValues) {
  const trimToNull = (value: string) => {
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  };

  return {
    title: values.title,
    author_id: values.author_id,
    author_name: values.author_name,
    series_name: trimToNull(values.series_name),
    series_num: trimToNull(values.series_num),
    type_id: values.type_id as number,
    location_id: values.location_id as number,
    isbn: trimToNull(values.isbn),
    donated_by: trimToNull(values.donated_by),
    comments: values.comments.trim() === '' ? null : values.comments,
    reviews: values.reviews.trim() === '' ? null : values.reviews,
  };
}

// Format Series + series num nicely
export function formatSeries(
  seriesName: string | null,
  seriesNum: string | null,
): string {
  if (!seriesName) {
    return '';
  }
  return seriesNum != null ? `${seriesName} #${seriesNum}` : seriesName;
}

// Dates come back from the API as ISO strings - render as a date DD/MM/YYYY
export function formatDate(value: string | null): string {
  if (!value) {
    return '';
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function getStatusBadges(item: ItemStatusFlags): string[] {
  const badges: string[] = [];

  if (item.is_borrowable) {
    badges.push('Borrowable');
  }
  if (item.is_damaged) {
    badges.push('Damaged');
  }
  if (item.is_awol) {
    badges.push('AWOL');
  }
  if (item.is_retired) {
    badges.push('Retired');
  }

  return badges;
}

// helper functions for validating ISBNs
function isValidIsbn10(value: string): boolean {
  if (!/^\d{9}[\dX]$/.test(value)) {
    return false;
  }

  let sum = 0;
  for (let i = 0; i < 10; i += 1) {
    const char = value[i];
    const digit = char === 'X' ? 10 : Number(char);
    sum += (10 - i) * digit;
  }

  return sum % 11 === 0;
}

function isValidIsbn13(value: string): boolean {
  if (!/^\d{13}$/.test(value)) {
    return false;
  }

  let sum = 0;
  for (let i = 0; i < 13; i += 1) {
    const digit = Number(value[i]);
    sum += digit * (i % 2 === 0 ? 1 : 3);
  }

  return sum % 10 === 0;
}

// Accepts hyphens/spaces in the input (e.g. "978-0-13-468599-1") and
// strips them before validating. An empty string is not valid
export function isValidIsbn(rawValue: string): boolean {
  const value = rawValue.replace(/[-\s]/g, '').toUpperCase();

  if (value.length === 10) {
    return isValidIsbn10(value);
  }
  if (value.length === 13) {
    return isValidIsbn13(value);
  }
  return false;
}
