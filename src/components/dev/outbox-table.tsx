import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatUtcTimestamp } from "@/lib/format-utc-timestamp";
import { OutboxMessageBody } from "./outbox-message-body";

/** Header cells scope the column below them (a plain value, not user-visible text). */
const COLUMN = "col";

export interface OutboxTableLabels {
  readonly caption: string;
  readonly to: string;
  readonly subject: string;
  readonly received: string;
  /** The zone name that follows each time; the times are read in UTC. */
  readonly utc: string;
  readonly message: string;
}

export interface OutboxTableRow {
  readonly id: number;
  readonly toAddress: string;
  readonly subject: string;
  readonly bodyText: string;
  readonly createdAt: Date;
}

interface OutboxTableProps {
  readonly rows: readonly OutboxTableRow[];
  readonly labels: OutboxTableLabels;
}

/** The test mailbox as a semantic table: caption, column headers, one row per message. */
export function OutboxTable({ rows, labels }: OutboxTableProps) {
  return (
    <Table>
      <TableCaption className="sr-only">{labels.caption}</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead scope={COLUMN}>{labels.to}</TableHead>
          <TableHead scope={COLUMN}>{labels.subject}</TableHead>
          <TableHead scope={COLUMN}>{labels.received}</TableHead>
          <TableHead scope={COLUMN}>{labels.message}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.id}>
            <TableCell className="align-top break-all whitespace-normal">{row.toAddress}</TableCell>
            <TableCell className="align-top [overflow-wrap:anywhere] break-words whitespace-normal">
              {row.subject}
            </TableCell>
            <TableCell className="align-top whitespace-nowrap">
              <time dateTime={row.createdAt.toISOString()}>
                {`${formatUtcTimestamp(row.createdAt)} ${labels.utc}`}
              </time>
            </TableCell>
            <TableCell className="align-top whitespace-normal">
              <OutboxMessageBody text={row.bodyText} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
