-- Disposable DB only, before Revenue Engine migration.
insert into auth.users(id,email) values
 ('10000000-0000-4000-8000-000000000001','seller-a@example.invalid'),
 ('10000000-0000-4000-8000-000000000002','reviewer-a@example.invalid'),
 ('10000000-0000-4000-8000-000000000003','seller-b@example.invalid'),
 ('10000000-0000-4000-8000-000000000004','technical-a@example.invalid'),
 ('10000000-0000-4000-8000-000000000005','suspended-a@example.invalid');
insert into public.profiles(id,display_name) select id,'Synthetic test' from auth.users;
insert into public.organizations(id,name) values
 ('20000000-0000-4000-8000-000000000001','Synthetic A'),
 ('20000000-0000-4000-8000-000000000002','Synthetic B');
insert into public.memberships(organization_id,profile_id,status) values
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','active'),
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','active'),
 ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000003','active'),
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000004','active'),
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000005','suspended');
insert into public.membership_roles(organization_id,profile_id,role_code)
 select organization_id,profile_id,case when right(profile_id::text,1)='4' then 'technical_admin' else 'sales' end from public.memberships;
insert into public.membership_roles(organization_id,profile_id,role_code)
 values('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','management'),
 ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000003','management');
insert into public.crm_companies(id,organization_id,business_id,name,industry,uusimaa,employees,projects_over_3000,decision_maker_verified,status,status_evidence,assigned_to)
 values
 ('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','1234567-1','Synthetic A','remodeling',true,4,true,true,'OK','Fixture evidence','10000000-0000-4000-8000-000000000001'),
 ('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','2345678-0','Synthetic B','remodeling',true,4,true,true,'OK','Fixture evidence','10000000-0000-4000-8000-000000000003'),
 ('30000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000001','4567890-7','Synthetic blocked','remodeling',true,4,true,true,'ESTO','Synthetic prior opt-out',null);
insert into public.crm_contacts(id,organization_id,company_id,name) values
 ('40000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','Synthetic contact A'),
 ('40000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000002','Synthetic contact B');

insert into public.crm_intake_records(id,organization_id,source_name,source_version,source_row,source_kind,name,business_id,review_status,raw_record,linked_company_id) values
 ('60000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','fixture','1',1,'prospect','Synthetic A','1234567-1','EPÄSELVÄ','{}','30000000-0000-4000-8000-000000000001'),
 ('60000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','fixture','1',2,'prospect','Unresolved synthetic',null,'EPÄSELVÄ','{}',null),
 ('60000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000001','fixture','1',3,'suppression','Unresolved opt-out',null,'HOLD','{}',null),
 ('60000000-0000-4000-8000-000000000004','20000000-0000-4000-8000-000000000002','fixture','1',1,'prospect','Synthetic B','2345678-0','EPÄSELVÄ','{}','30000000-0000-4000-8000-000000000002');
