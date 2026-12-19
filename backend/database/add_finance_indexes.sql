CREATE INDEX IF NOT EXISTS idx_transactions_completed_created_at
  ON public.transactions (created_at)
  WHERE status = 'completed';

CREATE INDEX IF NOT EXISTS idx_transaction_items_tx_id
  ON public.transaction_items (transaction_id);

CREATE INDEX IF NOT EXISTS idx_expenses_created_at
  ON public.expenses (created_at);
