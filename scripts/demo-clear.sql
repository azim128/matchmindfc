-- Removes all demo data created by scripts/demo-data.sql.
delete from events where match_id in (select id from matches where slug like 'demo-%');
delete from prizes where title_bn = 'অফিসিয়াল জার্সি (ডেমো)';
delete from matches where slug like 'demo-%';
delete from rounds where slug like '%-demo';
delete from users where phone like '0199900%' and is_guest;
delete from sponsors where name = 'Cha Adda (ডেমো)';
