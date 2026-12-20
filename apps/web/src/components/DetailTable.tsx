import type { ReactNode } from 'react';
import { getListRowClass } from '../lib/listRows';

export type DetailRow = {
  label: string;
  value: ReactNode;
  show?: boolean;
};

function rowClass(index: number): string {
  return index === 0 ? 'bg1' : getListRowClass(index - 1);
}

export function DetailTable({ rows }: { rows: DetailRow[] }) {
  const visibleRows = rows.filter((row) => row.show !== false);

  return (
    <table className="list" width="99%">
      <tbody>
        {visibleRows.map((row, index) => (
          <tr className={rowClass(index)} key={row.label}>
            <th>{row.label}</th>
            <td>{row.value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
