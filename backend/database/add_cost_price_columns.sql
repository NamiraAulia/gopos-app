-- Add cost_price and is_estimated_cost to transaction_items
ALTER TABLE public.transaction_items
  ADD COLUMN IF NOT EXISTS cost_price bigint DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_estimated_cost boolean DEFAULT false;

-- Auto-populate cost_price on future POS inserts
CREATE OR REPLACE FUNCTION public.set_transaction_item_cost_price()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_best_price bigint := 0;
  v_conv bigint := COALESCE(NEW.conversion_used, 1);
  v_unit_price bigint := COALESCE(NEW.unit_price, 0);
BEGIN
  IF COALESCE(NEW.cost_price, 0) > 0 THEN
    RETURN NEW;
  END IF;

  IF NEW.product_id IS NOT NULL THEN
    SELECT COALESCE(best_price, 0) INTO v_best_price
    FROM public.products WHERE id = NEW.product_id;
  END IF;

  IF v_best_price > 0 THEN
    NEW.cost_price := v_best_price * v_conv;
    NEW.is_estimated_cost := false;
  ELSE
    NEW.is_estimated_cost := true;
    IF COALESCE(NEW.product_name, '') ~* 'TELUR' THEN
      NEW.cost_price := ROUND(v_unit_price * 0.985);
    ELSIF v_unit_price > 50000 OR COALESCE(NEW.product_name, '') ~* '\m(DUS|IKAT|BAL|BOX|KARTON|KRAT|PAK)\M' THEN
      NEW.cost_price := ROUND(v_unit_price * 0.965);
    ELSIF v_unit_price >= 10000 THEN
      NEW.cost_price := ROUND(v_unit_price * 0.93);
    ELSE
      NEW.cost_price := ROUND(v_unit_price * 0.90);
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_set_transaction_item_cost_price ON public.transaction_items;
CREATE TRIGGER trg_set_transaction_item_cost_price
  BEFORE INSERT ON public.transaction_items
  FOR EACH ROW
  EXECUTE FUNCTION public.set_transaction_item_cost_price();
