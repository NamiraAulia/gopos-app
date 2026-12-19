CREATE OR REPLACE FUNCTION public.get_finance_pdf_report(
  p_start_date date DEFAULT (date_trunc('month', (now() AT TIME ZONE 'Asia/Jakarta'))::date),
  p_end_date date DEFAULT ((now() AT TIME ZONE 'Asia/Jakarta')::date),
  p_product_limit integer DEFAULT 50
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_start   timestamptz := (p_start_date::timestamp AT TIME ZONE 'Asia/Jakarta');
  v_end     timestamptz := ((p_end_date + 1)::timestamp AT TIME ZONE 'Asia/Jakarta');
  v_daily   jsonb;
  v_monthly jsonb;
  v_pay     jsonb;
  v_exp     jsonb;
  v_prods   jsonb;
  v_sum     jsonb;
BEGIN
  -- Single-pass materialized temp tables for fast aggregation across large ranges
  CREATE TEMP TABLE _tmp_tx ON COMMIT DROP AS
  SELECT id,
         (created_at AT TIME ZONE 'Asia/Jakarta')::date AS dt,
         total_amount,
         COALESCE(NULLIF(TRIM(payment_method), ''), 'lainnya') AS payment_method
  FROM public.transactions
  WHERE status = 'completed'
    AND created_at >= v_start
    AND created_at < v_end;

  CREATE INDEX ON _tmp_tx (id);
  CREATE INDEX ON _tmp_tx (dt);

  CREATE TEMP TABLE _tmp_items ON COMMIT DROP AS
  SELECT t.dt,
         COALESCE(NULLIF(TRIM(ti.product_name), ''), 'Produk Tanpa Nama') AS product_name,
         ti.qty,
         ti.subtotal,
         ROUND(COALESCE(ti.cost_price, 0) * ti.qty)::bigint AS item_hpp,
         (COALESCE(ti.is_estimated_cost, false) = false AND COALESCE(ti.cost_price, 0) > 0) AS is_real_hpp
  FROM public.transaction_items ti
  JOIN _tmp_tx t ON t.id = ti.transaction_id;

  CREATE TEMP TABLE _tmp_exp ON COMMIT DROP AS
  SELECT (created_at AT TIME ZONE 'Asia/Jakarta')::date AS dt,
         COALESCE(NULLIF(TRIM(category), ''), 'Lainnya') AS category,
         amount
  FROM public.expenses
  WHERE created_at >= v_start
    AND created_at < v_end;

  -- 1. Daily breakdown
  WITH days AS (
    SELECT generate_series(p_start_date, p_end_date, interval '1 day')::date AS d
  ),
  tx_d AS (
    SELECT dt AS d, COUNT(*)::bigint AS tx_count, COALESCE(SUM(total_amount), 0)::bigint AS income
    FROM _tmp_tx GROUP BY 1
  ),
  hpp_d AS (
    SELECT dt AS d, COALESCE(SUM(item_hpp), 0)::bigint AS hpp
    FROM _tmp_items GROUP BY 1
  ),
  exp_d AS (
    SELECT dt AS d, COALESCE(SUM(amount), 0)::bigint AS expense
    FROM _tmp_exp GROUP BY 1
  )
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'period_key', to_char(days.d, 'YYYY-MM-DD'),
      'tx_count', COALESCE(tx_d.tx_count, 0),
      'income', COALESCE(tx_d.income, 0),
      'hpp', COALESCE(hpp_d.hpp, 0),
      'gross_profit', COALESCE(tx_d.income, 0) - COALESCE(hpp_d.hpp, 0),
      'expense', COALESCE(exp_d.expense, 0),
      'net_profit', COALESCE(tx_d.income, 0) - COALESCE(hpp_d.hpp, 0) - COALESCE(exp_d.expense, 0)
    ) ORDER BY days.d
  ), '[]'::jsonb)
  INTO v_daily
  FROM days
  LEFT JOIN tx_d ON tx_d.d = days.d
  LEFT JOIN hpp_d ON hpp_d.d = days.d
  LEFT JOIN exp_d ON exp_d.d = days.d;

  -- 2. Monthly breakdown
  WITH months AS (
    SELECT generate_series(
      date_trunc('month', p_start_date)::date,
      date_trunc('month', p_end_date)::date,
      interval '1 month'
    )::date AS m
  ),
  tx_m AS (
    SELECT date_trunc('month', dt)::date AS m, COUNT(*)::bigint AS tx_count, COALESCE(SUM(total_amount), 0)::bigint AS income
    FROM _tmp_tx GROUP BY 1
  ),
  hpp_m AS (
    SELECT date_trunc('month', dt)::date AS m, COALESCE(SUM(item_hpp), 0)::bigint AS hpp
    FROM _tmp_items GROUP BY 1
  ),
  exp_m AS (
    SELECT date_trunc('month', dt)::date AS m, COALESCE(SUM(amount), 0)::bigint AS expense
    FROM _tmp_exp GROUP BY 1
  )
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'period_key', to_char(months.m, 'YYYY-MM'),
      'tx_count', COALESCE(tx_m.tx_count, 0),
      'income', COALESCE(tx_m.income, 0),
      'hpp', COALESCE(hpp_m.hpp, 0),
      'gross_profit', COALESCE(tx_m.income, 0) - COALESCE(hpp_m.hpp, 0),
      'expense', COALESCE(exp_m.expense, 0),
      'net_profit', COALESCE(tx_m.income, 0) - COALESCE(hpp_m.hpp, 0) - COALESCE(exp_m.expense, 0)
    ) ORDER BY months.m
  ), '[]'::jsonb)
  INTO v_monthly
  FROM months
  LEFT JOIN tx_m ON tx_m.m = months.m
  LEFT JOIN hpp_m ON hpp_m.m = months.m
  LEFT JOIN exp_m ON exp_m.m = months.m;

  -- 3. Payment reconciliation
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object('payment_method', payment_method, 'tx_count', cnt, 'total_amount', total)
    ORDER BY total DESC
  ), '[]'::jsonb)
  INTO v_pay
  FROM (
    SELECT payment_method, COUNT(*)::bigint AS cnt, COALESCE(SUM(total_amount), 0)::bigint AS total
    FROM _tmp_tx GROUP BY 1
  ) p;

  -- 4. Expense breakdown
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object('category', category, 'expense_count', cnt, 'total_amount', total)
    ORDER BY total DESC
  ), '[]'::jsonb)
  INTO v_exp
  FROM (
    SELECT category, COUNT(*)::bigint AS cnt, COALESCE(SUM(amount), 0)::bigint AS total
    FROM _tmp_exp GROUP BY 1
  ) e;

  -- 5. Top products sold
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'product_name', product_name,
      'total_qty', total_qty,
      'total_revenue', total_revenue,
      'total_hpp', total_hpp,
      'gross_profit', total_revenue - total_hpp
    )
  ), '[]'::jsonb)
  INTO v_prods
  FROM (
    SELECT product_name,
           ROUND(COALESCE(SUM(qty), 0)::numeric, 2) AS total_qty,
           COALESCE(SUM(subtotal), 0)::bigint AS total_revenue,
           COALESCE(SUM(item_hpp), 0)::bigint AS total_hpp
    FROM _tmp_items
    GROUP BY 1
    ORDER BY total_revenue DESC
    LIMIT p_product_limit
  ) pr;

  -- 6. Summary
  WITH tx_s AS (
    SELECT COUNT(*)::bigint AS tx_count, COALESCE(SUM(total_amount), 0)::bigint AS total_income FROM _tmp_tx
  ),
  hpp_s AS (
    SELECT COUNT(*)::bigint AS items_total,
           COUNT(*) FILTER (WHERE is_real_hpp)::bigint AS items_covered,
           COALESCE(SUM(item_hpp), 0)::bigint AS total_hpp
    FROM _tmp_items
  ),
  exp_s AS (
    SELECT COALESCE(SUM(amount), 0)::bigint AS total_expense FROM _tmp_exp
  )
  SELECT jsonb_build_object(
    'tx_count', tx_s.tx_count,
    'total_income', tx_s.total_income,
    'total_hpp', hpp_s.total_hpp,
    'gross_profit', tx_s.total_income - hpp_s.total_hpp,
    'total_expense', exp_s.total_expense,
    'net_profit', tx_s.total_income - hpp_s.total_hpp - exp_s.total_expense,
    'hpp_items_total', hpp_s.items_total,
    'hpp_items_covered', hpp_s.items_covered
  )
  INTO v_sum
  FROM tx_s, hpp_s, exp_s;

  RETURN jsonb_build_object(
    'start_date', to_char(p_start_date, 'YYYY-MM-DD'),
    'end_date', to_char(p_end_date, 'YYYY-MM-DD'),
    'summary', v_sum,
    'daily_rows', v_daily,
    'monthly_rows', v_monthly,
    'payment_breakdown', v_pay,
    'expense_breakdown', v_exp,
    'top_products', v_prods
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_finance_pdf_report(date, date, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_finance_pdf_report(date, date, integer) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_finance_pdf_report(date, date, integer) TO authenticated;
