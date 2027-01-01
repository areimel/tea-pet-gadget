import { Button } from "../../components/common/Button";
import { FieldError } from "../../components/common/Field";
import { Spinner } from "../../components/common/Spinner";

/** What a panel shows before its state has arrived, or when asking for it failed. */
export function Waiting({ id, error, onRetry }: { id: string; error: string | null; onRetry(): void }) {
  if (!error) return <Spinner label="Loading" />;
  return (
    <div className="flex flex-col items-start gap-3">
      <FieldError id={id}>{error}</FieldError>
      <Button variant="quiet" onClick={onRetry}>Try again</Button>
    </div>
  );
}
