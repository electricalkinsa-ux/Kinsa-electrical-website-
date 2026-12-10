update public.categories
set
  icon = case slug
    when 'lighting-led-bulbs' then '💡'
    when 'emergency-lighting' then '🔦'
    when 'batteries' then '🔋'
    when 'chargers-cables' then '🔌'
    when 'electrical-accessories' then '⚡'
    when 'switches-sockets' then '🔘'
    when 'cctv-security' then '📹'
    when 'electric-fencing' then '⚡'
    when 'drills-power-tools' then '🛠️'
    when 'toolboxes-hand-tools' then '🧰'
    when 'water-pumps' then '💧'
    when 'electrical-tapes' then '🧵'
    when 'screwdrivers-installation-tools' then '🔧'
    when 'solar-lighting' then '☀️'
    else '⚙️'
  end,
  whatsapp_message = case slug
    when 'lighting-led-bulbs' then 'Please share available LED lighting options and current prices.'
    when 'emergency-lighting' then 'Please share available rechargeable and emergency lighting options and prices.'
    when 'batteries' then 'Please confirm available CR2032, CR2025, CR2016, A23/23A and A27/27A batteries and prices.'
    when 'chargers-cables' then 'Please share available chargers, cables and adapters with prices.'
    when 'electrical-accessories' then 'Please share available electrical accessories and current prices.'
    when 'switches-sockets' then 'Please share available switches, sockets and fittings with prices.'
    when 'cctv-security' then 'Please share available CCTV and security products with prices.'
    when 'electric-fencing' then 'Please share available electric fencing products and prices.'
    when 'drills-power-tools' then 'Please share available drills and power tools with prices.'
    when 'toolboxes-hand-tools' then 'Please share available toolboxes and hand tools with prices.'
    when 'water-pumps' then 'Please share available water pumps and prices.'
    when 'electrical-tapes' then 'Please share available electrical tapes and prices.'
    when 'screwdrivers-installation-tools' then 'Please share available screwdrivers and installation tools with prices.'
    when 'solar-lighting' then 'Please share available solar products and prices.'
    else 'Please share available products and current prices.'
  end;

create or replace function private.track_product_stock()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  stock_delta integer;
begin
  if tg_op = 'INSERT' then
    stock_delta := coalesce(new.stock_quantity, 0);
    if stock_delta > 0 then
      insert into public.inventory_movements
        (product_id, movement_type, quantity_change, note, created_by)
      values
        (new.id, 'opening', stock_delta, 'Opening stock recorded when product was created.', (select auth.uid()));
    end if;
    return new;
  end if;

  stock_delta := coalesce(new.stock_quantity, 0) - coalesce(old.stock_quantity, 0);
  if stock_delta <> 0 then
    insert into public.inventory_movements
      (product_id, movement_type, quantity_change, note, created_by)
    values
      (new.id, 'adjustment', stock_delta, 'Manual stock adjustment made in the KINSA product editor.', (select auth.uid()));
  end if;
  return new;
end;
$$;

revoke all on function private.track_product_stock() from public, anon, authenticated;

drop trigger if exists products_track_stock on public.products;
create trigger products_track_stock
after insert or update of stock_quantity on public.products
for each row execute function private.track_product_stock();
