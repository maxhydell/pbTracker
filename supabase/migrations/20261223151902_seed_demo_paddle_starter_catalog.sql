insert into public.demo_paddles(name,brand,category,image_url,sort_order)
select seed.name,seed.brand,seed.category,null,seed.sort_order
from (values
  ('SLK Halo Power XL','Selkirk','Power',10),
  ('SLK Halo Power Max','Selkirk','Power',20),
  ('Luxx Control Air Invikta','Selkirk','Control',30),
  ('Luxx Control Air Epic','Selkirk','Control',40),
  ('Vanguard Power Air Invikta','Selkirk','Power',50),
  ('Labs Project 008','Selkirk Labs','All-court',60)
) as seed(name,brand,category,sort_order)
where not exists (
  select 1 from public.demo_paddles existing
  where lower(existing.name)=lower(seed.name)
);

update public.demo_paddles
set image_url=null
where image_url is not null and btrim(image_url)='';
