# Tietosanasto – ehdokasskeema, ei live-inventaario

Lähde: RLS-migraatio `20261226021432` ja tekninen lisämigraatio `20261226021439`. Kaikki ajat ovat `timestamptz`. Ellei erikseen mainita, sarake on NOT NULL. PostgreSQL tallentaa ajanhetken; näyttöaikavyöhyke ratkaistaan käyttöliittymässä. Tunnisteisiin ei sisälly henkilötietoa.

ER-kuva: [Mermaid-lähde](ER.mmd). Kuvassa `PK`-merkintä useassa sarakkeessa tarkoittaa yhtä yhdistelmäavainta, ei erillisiä yksilöllisiä avaimia.

## organizations

| Sarake | Tyyppi | Oletus / rajoite | Merkitys |
|---|---|---|---|
| id | uuid | PK, gen_random_uuid() | Organisaation tekninen identiteetti |
| name | text | trim-pituus 1–200 | Nimi; **ei globaalia yksilöllisyysväitettä** |
| active | boolean | true | Olemassa olevan RLS-mallin pääsykatkaisin; false estää organisaatiopääsyn |
| created_at | timestamptz | now(), muokkaus estetty triggerillä | Luontiaika |
| updated_at | timestamptz | now(), DB-triggeri | Viimeinen todellinen muutos |

PK-indeksi `id`. Organisaation poistaminen on audit-triggerissä estetty. `active=false` ei ole henkilötietojen poistomenettely eikä hyväksytty liiketoiminnan arkistointimalli.

## profiles

| Sarake | Tyyppi | Oletus / rajoite | Merkitys |
|---|---|---|---|
| id | uuid | PK, FK auth.users(id), ON DELETE RESTRICT | Supabase-identiteetti; tunnistetta ei generoida erikseen |
| display_name | text | trim-pituus 1–120 | Käyttäjän minimaalinen näyttönimi, ei HR-rekisteri |
| created_at | timestamptz | now(), muuttumaton | Luontiaika |
| updated_at | timestamptz | now(), DB-triggeri | Viimeinen todellinen muutos |

PK-indeksi `id`. Profiili on organisaatioiden välillä jaettu identiteetti, ei tenantin asiakas-/henkilöstötietue. Asiakas saa lukea vain oman profiilinsa ja muuttaa vain omaa display_name-arvoaan. Organisaatiokohtaisten henkilötietojen omistajuus/eristys vaatii oman hyväksytyn mallinsa. Auth-käyttäjän poistaminen estyy FK-riippuvuuksien ollessa voimassa; oikeutta tietojen poistamiseen ei saa merkitä toteutetuksi tämän perusteella.

## memberships

| Sarake | Tyyppi | Oletus / rajoite | Merkitys |
|---|---|---|---|
| organization_id | uuid | PK:n osa, FK organizations(id), RESTRICT | Tenant-raja |
| profile_id | uuid | PK:n osa, FK profiles(id), RESTRICT | Organisaation jäsen |
| status | text | active; CHECK IN ('active','suspended') | Olemassa olevan mallin jäsenyyden tila |
| created_at | timestamptz | now(), muuttumaton | Luontiaika |
| updated_at | timestamptz | now(), DB-triggeri | Viimeinen todellinen muutos |

PK/UNIQUE `(organization_id, profile_id)` estää saman jäsenyyden kahdentamisen. Lisäindeksi `memberships_profile_idx(profile_id,organization_id)` tukee käyttäjän organisaatioiden hakua. Jäsenyyden avain on audit-triggerissä muuttumaton. Suspended-jäsen ei saa organisaation oikeuksia.

## roles

| Sarake | Tyyppi | Rajoite | Merkitys |
|---|---|---|---|
| code | text | PK, ^[a-z][a-z0-9_]*$ | Jaetun roolipohjan vakaa koodi |
| label | text | NOT NULL | Roolin nimi |
| created_at | timestamptz | now(), muuttumaton | Katalogirivin luontiaika |
| updated_at | timestamptz | now(), DB-triggeri | Katalogirivin muokkausaika |

Luettelo: management, sales, accounts, production, finance, hr, technical_admin. Roolipohja ei ole käyttäjän globaali rooli. Määritys kulkee aina membership_rolesin organisaatioavaimen kautta. Vain katselmoitu tietokantaoperaattorin migraatio voi muuttaa katalogia. Tekstimuotoinen luonnollinen PK säilytetään; UUID-vaatimuksen ulottaminen myös katalogeihin on erillinen päätös, ei hiljainen avainvaihto.

## permissions

| Sarake | Tyyppi | Rajoite | Merkitys |
|---|---|---|---|
| code | text | PK, ^[a-z][a-z0-9_]*[.][a-z][a-z0-9_]*$ | Vakaa alue.operaatio-koodi |
| label | text | NOT NULL | Oikeuden selite |
| created_at | timestamptz | now(), muuttumaton | Luontiaika |
| updated_at | timestamptz | now(), DB-triggeri | Muokkausaika |

21 oikeutta: organization.members_read, audit.read, management.read/write; sales/accounts/production/finance/hr .read/.create/.update; technical.read/.update. Ei delete- tai wildcard-oikeuksia. PK-indeksi `code`.

## role_permissions

| Sarake | Tyyppi | Rajoite | Merkitys |
|---|---|---|---|
| role_code | text | PK:n osa, FK roles(code), RESTRICT | Roolipohja |
| permission_code | text | PK:n osa, FK permissions(code), RESTRICT | Roolin eksplisiittinen oikeus |
| created_at | timestamptz | now(), muuttumaton | Luontiaika |
| updated_at | timestamptz | now(), DB-triggeri | Muokkausaika |

PK/UNIQUE `(role_code,permission_code)`. Ei sovelluksen kirjoitusoikeutta. Rooli ei peri toisen roolin oikeuksia. Johto ja tekninen ylläpito eivät saa talous-/HR-oikeuksia ilman erillistä määritystä.

## membership_roles

| Sarake | Tyyppi | Rajoite | Merkitys |
|---|---|---|---|
| organization_id | uuid | PK:n osa, yhdistelmä-FK memberships | Määrityksen tenant |
| profile_id | uuid | PK:n osa, yhdistelmä-FK memberships | Määrityksen käyttäjä |
| role_code | text | PK:n osa, FK roles(code), RESTRICT | Myönnetty roolipohja |
| granted_at | timestamptz | now() | Tämän määrityksen luonti-/myöntämisaika |

Yksi PK `(organization_id,profile_id,role_code)` estää duplikaatit. FK `(organization_id,profile_id)` estää roolin myöntämisen olemattomaan tai väärän organisaation jäsenyyteen. UPDATE estetään triggerissä: rooli perutaan ja myönnetään uudelleen. Siksi ei updated_at-saraketta. Sovellusasiakkaat, mukaan lukien johto/tekninen ylläpito, eivät voi myöntää tai perua rooleja. Operaattorin toistettu `INSERT ... ON CONFLICT (...) DO NOTHING` ei luo uutta riviä eikä toista INSERT-auditointia; tämä on testattu vain eristetyssä tietokannassa, ei julkinen provisionointirajapinta.

## audit_logs

| Sarake | Tyyppi | Rajoite | Merkitys |
|---|---|---|---|
| id | uuid | PK, gen_random_uuid() | Tapahtuman identiteetti |
| organization_id | uuid | FK organizations(id), RESTRICT | Tapahtuman tenant |
| actor_id | uuid | nullable, ei FK:ta | auth.uid() operaation aikana; puuttuu ilman käyttäjäkontekstia |
| event | text | NOT NULL | Triggerin tuottama taulu.operaatio |
| subject_id | uuid | nullable, ei FK:ta | Historiallinen kohdeidentiteetti |
| role_code | text | nullable, ei FK:ta | Historiallinen roolikoodi |
| old_state | text | nullable | Vanha active/status/grant-tila |
| new_state | text | nullable | Uusi active/status/grant-tila |
| occurred_at | timestamptz | clock_timestamp() | Tapahtuma-aika |

PK `id`, hakuindeksi `audit_logs_org_time_idx(organization_id,occurred_at DESC)`. Actor/subject/role ovat tarkoituksellisesti historiallisia attribuutioita, eivät omistajia tai referenssieheyden kautta eläviä profiilirivejä. Tietokantaoperaattorin tunnistettavuuden parantaminen vaatii erillisen päätöksen, koska auth.uid() voi olla NULL.

Triggerit kattavat organizations-, memberships- ja membership_roles-muutokset, eivät kaikkia profiili- tai katalogiarvoja eivätkä luku-/kieltotapahtumia. Sovellus ei voi kirjoittaa, muuttaa, poistaa tai truncatoida lokia. Omistaja/superuser voi; tämä ei ole muuttumaton ulkoinen auditointijärjestelmä. Lokin säilytysaika ja henkilötietojen poistopolku ovat avoimia.

## Omistajuuden neljä eri merkitystä

1. **Tenant-omistajuus:** organization_id niissä riveissä, joissa tieto kuuluu organisaatiolle. Katalogit ovat jaettuja ja profiles minimaalinen oma identiteetti.
2. **Identiteettisidos:** profiles.id → auth.users.id; ei tarkoita henkilöstötietojen omistajuutta.
3. **Tekninen DB-omistaja:** migraation suorittava rooli omistaa objektit. Tarkkaa tuotantoroolia ei ole varmennettu. Se ei ole sovelluksen technical_admin.
4. **Liiketoimintavastuuhenkilö:** esimerkiksi projektin vastuuhenkilö/asiakkuusvastaava – ei määritelty eikä toteutettu ilman liiketoimintapäätöstä.

Generoidut TypeScript-tyypit kuvaavat rakennetta ja nullable/default-ominaisuuksia. Ne **eivät** kuvaa käyttöoikeuksia, RLS:ää, CHECK-arvojen union-tyyppejä tai lupaa kirjoittaa audit-lokia. Suorat rivityypit eivät korvaa palvelinvaltuutusta tai tietokannan rajoitteita.
