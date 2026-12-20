import type { ReactNode } from 'react';

export type DetailRow = {
  label: string;
  value: ReactNode;
  show?: boolean;
};

function rowClass(index: number): string {
  if (index === 0) {
    return 'bg1';
  }
  return index % 2 === 1 ? 'bg2' : 'bg3';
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
