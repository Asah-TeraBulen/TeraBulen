-- Produk terlaris. Definisi perlu disetujui DS.
-- ipos_history: total_terjual_historis dari katalog IPOS.
-- web_orders: pesanan web berstatus completed, 30 hari terakhir.
-- security_invoker: view ikut RLS tabel asal, jadi tidak bocor lewat Data API Supabase.
create view v_top_products with (security_invoker = true) as
select p.id as product_id, 'ipos_history'::text as source, p.ipos_sold_total::bigint as sold_qty
from products p
union all
select oi.product_id, 'web_orders', sum(oi.qty)::bigint
from order_items oi
join orders o on o.id = oi.order_id
where o.status = 'completed' and o.created_at >= now() - interval '30 days'
group by oi.product_id;
