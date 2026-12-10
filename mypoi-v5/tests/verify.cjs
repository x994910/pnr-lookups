const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),test=require('node:test');
const bundle=process.env.MYPOI_TEST_BUNDLE || (fs.existsSync(__dirname+'/../engine-latest.json')
  ? require('../engine-latest.json').engine : 'pnr-engine-1.0.2.js');
const context={Intl,Date};vm.createContext(context);vm.runInContext(fs.readFileSync(__dirname+'/../'+bundle,'utf8'),context);const P=context.MyPOIEngine;
const air=JSON.parse(fs.readFileSync(__dirname+'/../airports.json','utf8'));
const parse=s=>P.parse(s,2026),first=s=>parse(s).bookings[0];
const tif="TIF+TESTER:I+ALICE MS:A:1'";
const docs="SSR+DOCS:HK:1:NZ:::::/P/NZL/TEST0001/NZL/12JAN90/F/12JAN30/TESTER/ALICE+::1'";
const tvl="TVL+161126:1800:171126:0900+SIN+AKL+NZ+281:Y'";
function testCase(name,fn){test(name,fn);}
const case3 = require('./case-3.cjs');
const requiresCase3Fix = case3.supportsCase3(bundle) ? false : 'Introduced in engine 1.0.6';
const aliasBooking = (text = case3.alias, ref = '1') =>
  case3.traveller + case3.docs(case3.named) + case3.docs(text) + case3.inbound + case3.docs(text, ref);

test('Case #3 joins consecutive DOCS components inside a given name', {skip:requiresCase3Fix}, () => {
  const input = case3.traveller + case3.docs(case3.named.replace('WESTERLY', 'WES:TERLY'));
  assert.equal(first(input).passengers[0].given, 'ALICE ELEANOR WESTERLY');
});
test('Case #3 preserves boundary whitespace and escaped punctuation with custom UNA', {skip:requiresCase3Fix}, () => {
  const text = case3.named.replace('ALICE ELEANOR', 'AL!*ICE *ELEANOR');
  const segment = 'UNA*;,! ~SSR;DOCS*HK*1*NZ*****' + text + '~';
  assert.equal(first(segment).passengers[0].given, 'AL*ICE ELEANOR WESTERLY');
});
test('Case #3 retains one corroborated passenger and keeps the conflict warning', {skip:requiresCase3Fix}, () => {
  const book = first(aliasBooking());
  assert.equal(book.passengers.length, 1);
  assert.equal(book.passengers[0].ref, '1');
  assert.equal(book.passengers[0].details.docNo, 'CASE3TEST');
  assert.equal(book.docs.length, 3);
  assert.equal(book.passengers[0].docs.length, 1);
  assert.match(book.warnings.join(' '), /document reference.*conflicts/);
});
test('Case #3 reproduces the overlapping booking and flight groups with synthetic data', {skip:requiresCase3Fix}, () => {
  const book = first(case3.sample);
  assert.equal(book.passengers.length, 1);
  assert.equal(book.passengers[0].given, 'ALICE ELEANOR WESTERLY');
  assert.equal(book.passengers[0].details.docNo, 'CASE3TEST');
  assert.match(book.warnings.join(' '), /document reference.*conflicts/);
});
testCase('Case #3 keeps an FNU traveller with a different passport', () => {
  const book = first(aliasBooking(case3.alias.replace('CASE3TEST', 'CASE3OTHER')));
  assert.equal(book.passengers.length, 2);
  assert.equal(book.passengers[1].details.docNo, 'CASE3OTHER');
});
testCase('Case #3 keeps FNU with a missing or conflicting explicit reference', () => {
  for (const ref of ['', '2', '1+::2']) {
    assert.equal(first(aliasBooking(case3.alias, ref)).passengers.length, 2);
  }
});
testCase('Case #3 never treats infant FNU as an adult alias', () => {
  const input = aliasBooking(case3.alias).replaceAll('/F/', '/FI/');
  assert.equal(first(input).passengers.length, 2);
});
testCase('Case #3 keeps an actual TIF traveller named FNU', () => {
  const input = `TIF+${case3.aliasSurname}:I+FNU:A:2'` + aliasBooking();
  const book = first(input);
  assert.deepEqual(Array.from(book.passengers, p => p.ref), ['2', '1']);
  assert.equal(book.passengers[0].given, 'FNU');
});
testCase('Case #3 keeps FNU with a competing booking owner for the same passport', () => {
  const competing = "TIF+OTHER:I+BOB:A:2'" + case3.docs(case3.passport + 'OTHER/BOB');
  const book = first(competing + aliasBooking());
  assert.deepEqual(Array.from(book.passengers, p => p.ref), ['2', '1', '']);
});
testCase('Case #3 keeps FNU when the document tuple is incomplete or contradictory', () => {
  const normal = aliasBooking();
  for (const input of [normal.replaceAll('/12JAN31/', '//'), normal.replace(case3.named, case3.named.replace('12JAN31', '13JAN31'))]) {
    assert.equal(first(input).passengers.length, 2);
  }
});
testCase('Case #3 requires the original FNU group to have a traveller reference', () => {
  const input = case3.docs(case3.alias) + case3.traveller + case3.docs(case3.named) + case3.inbound + case3.docs(case3.alias, '1');
  assert.equal(first(input).passengers.length, 2);
});
testCase('Case #3 retains the FNU passport if the full-name passport cannot link to its owner', () => {
  const traveller = case3.traveller.replace('NORTHWIND', 'NORTH  WIND');
  const alias = case3.alias.replace('NORTHWIND', 'NORTH WIND');
  const named = case3.named.replace('NORTHWIND', 'NORTH WIND');
  const input = traveller + case3.docs(alias) + case3.inbound + case3.docs(named, '1') + case3.docs(alias, '1');
  const book = first(input);
  assert.equal(book.passengers.length, 2);
  assert.equal(book.passengers[0].details.docNo, undefined);
  assert.equal(book.passengers[1].given, 'FNU');
  assert.equal(book.passengers[1].details.docNo, 'CASE3TEST');
  assert.match(book.warnings.join(' '), /document reference.*conflicts/);
});
testCase('Case #3 preserves warnings for competing FNU passports in either DOCS order', () => {
  const firstDoc = case3.docs(case3.alias);
  const secondDoc = case3.docs(case3.alias.replace('CASE3TEST', 'CASE3OTHER'));
  for (const variants of [firstDoc + secondDoc, secondDoc + firstDoc]) {
    const input = case3.traveller + case3.docs(case3.named) + variants + case3.inbound + case3.docs(case3.alias, '1');
    const book = first(input);
    assert.equal(book.passengers.length, 2);
    assert.equal(book.passengers[0].details.docNo, 'CASE3TEST');
    assert.equal(book.passengers[1].given, 'FNU');
    assert.equal(book.passengers[1].details.docNo, undefined);
    assert.match(book.passengers[1].warnings.join(' '), /Multiple passport/);
    assert.match(book.warnings.join(' '), /document reference.*conflicts/);
  }
});
testCase('Case #3 retains both competing FNU documents when one is not a passport', () => {
  const passport = case3.docs(case3.alias);
  const identityCard = case3.docs(case3.alias.replace('/P/', '/I/').replace('CASE3TEST', 'CASE3CARD'));
  for (const variants of [passport + identityCard, identityCard + passport]) {
    const input = case3.traveller + case3.docs(case3.named) + variants + case3.inbound + case3.docs(case3.alias, '1');
    const book = first(input);
    assert.equal(book.passengers.length, 2);
    assert.deepEqual(Array.from(book.passengers[1].docs, record => record.docNo).sort(), ['CASE3CARD', 'CASE3TEST']);
    assert.match(book.warnings.join(' '), /document reference.*conflicts/);
  }
});
testCase('Official guide TIF attached title example',()=>assert.equal(P.readTIF(P.tokenize("TIF+JONES+JOHNMR:A'")[0])[0].given,'JOHN'));
testCase('Official guide TVL date line example',()=>{const f=P.readTVL(P.tokenize("TVL+100512:0100:090512:2030+HKG+YVR+CX+888'")[0],2026);assert.equal(f.arrDate.display,'09/05/2012');assert.equal(f.depTime,'0100');});
testCase('Official guide baggage total weight example',()=>{const b=P.readTBD(P.tokenize("TBD++3:84:700++HP+KL:4074902824:3:MSP'")[0]);assert.equal(b.weight,84);assert.equal(b.unit,'kg');assert.equal(b.pieces,3);});
testCase('EDIFACT release characters and segment terminators',()=>{const s=P.tokenize("TIF+O?'TEST:I+ALICE?+B:A:1'");assert.equal(s.length,1);assert.equal(s[0].c[0][0],"O'TEST");assert.equal(s[0].c[1][0],'ALICE+B');});
testCase('UNA custom separators',()=>{const s=P.tokenize('UNA*;,! ~TIF;TESTER*I;ALICE*A*1~');assert.equal(s[0].c[1][2],'1');});
testCase('One segment per line extract',()=>assert.equal(P.tokenize("TIF+TESTER+ALICE:A:1\nRCI+NZ:DEMO01\n"+tvl.slice(0,-1)).length,3));
testCase('Leap day validation',()=>{assert.equal(P.dateParts('290224').display,'29/02/2024');assert.equal(P.dateParts('290223'),null);assert.equal(P.dateParts('320126'),null);});
testCase('Missing and invalid times stay blank',()=>{assert.equal(P.time(''), '');assert.equal(P.time('2460'),'');assert.equal(P.time('0000'),'0000');});
testCase('Birth year cannot default to future century',()=>assert.equal(P.dateParts('12JAN40','birth',2026).display,'12/01/1940'));
testCase('Document maps by passenger reference',()=>{const b=first(tif+docs+tvl);assert.equal(b.passengers.length,1);assert.equal(b.passengers[0].details.docNo,'TEST0001');});
testCase('Passengers without DOCS are retained',()=>assert.equal(first(tif+docs+"TIF+OTHER:I+BOB:A:2'"+tvl).passengers.length,2));
testCase('Names with six letters are not mistaken for routes',()=>assert.equal(first("SSR+DOCS:HK:1:NZ:::::/P/NZL/TEST1/NZL/12JAN90/M/12JAN30/TESTER/ROBERT'").passengers[0].given,'ROBERT'));
testCase('Same name with distinct references stays distinct',()=>assert.equal(first(tif+"TIF+TESTER:I+ALICE MS:A:2'"+tvl).passengers.length,2));
testCase('Incomplete DOCS retains birth date without passport',()=>{const b=first(tif+"SSR+DOCS:HK:1:NZ::::://///12JAN90/F//TESTER/ALICE+::1'");assert.equal(b.passengers[0].details.dob,'12/01/1990');assert.equal(b.passengers[0].details.docNo,'');});
testCase('Conflicting passports do not silently choose one',()=>{const b=first(tif+docs+docs.replace('TEST0001','TEST0002'));assert.equal(b.passengers[0].details.docNo,undefined);assert.match(b.passengers[0].warnings[0],/Multiple passport/);});
testCase('Repeated DOCS deduplicates',()=>assert.equal(first(tif+docs+docs).passengers[0].details.docNo,'TEST0001'));
testCase('Infant DOCS in adult group is not assigned to the parent',()=>{const b=first(tif+docs+"SSR+DOCS:HK:1:NZ:::::/P/NZL/INFANT1/NZL/12JAN26/FI/12JAN30/TESTER/BABY'");assert.equal(b.passengers.length,2);assert.equal(b.passengers[0].details.docNo,'TEST0001');assert.equal(b.passengers[1].details.docNo,'INFANT1');});
testCase('Longer document name can match its passenger group',()=>{const b=first(tif+docs.replace('/ALICE+::1','/ALICE MARY'));assert.equal(b.passengers.length,1);assert.equal(b.passengers[0].given,'ALICE MARY');});
testCase('Short RCI accepted, booking update not creation',()=>{const b=first("RCI+NZ:DEMO01'DAT+700:161126:1200'"+tif);assert.equal(b.locators[0].locator,'DEMO01');assert.equal(b.bookingDate,'');});
testCase('Creation date comes from RCI',()=>assert.equal(first("RCI+NZ:DEMO01::011126:1200'"+tif).bookingDate,'01/11/2026'));
testCase('Multiple SRC bookings do not cross contaminate',()=>{const p=parse("SRC'RCI+NZ:AAA111'"+tif+tvl+"SRC'RCI+NZ:BBB222'TIF+OTHER+BOB:A:1'TVL+181126:1000:181126:1500+SYD+CHC+NZ+222:Y'");assert.equal(p.bookings.length,2);assert.equal(p.bookings[1].flights[0].arr,'CHC');assert.equal(p.bookings[1].passengers[0].surname,'OTHER');});
testCase('History excluded',()=>assert.equal(first(tif+tvl+"SAC+++A'TVL+010126:1000:010126:1500+SYD+CHC+NZ+222:Y'").flights.length,1));
testCase('Codeshare carriers and TRA supported',()=>{const b=first(tif+tvl.replace('+NZ+','+SQ:NZ+')+"TRA+NZ+281:Y'");assert.equal(b.flights[0].carrier,'SQ');assert.equal(b.flights[0].operatingCarrier,'NZ');});
testCase('Optional TVL date variation does not shift fields',()=>{const f=P.readTVL(P.tokenize(tvl.replace(':0900+',':0900:1+'))[0],2026);assert.equal(f.dep,'SIN');assert.equal(f.arr,'AKL');});
testCase('Singapore to NZ summer conversion',()=>{const r=P.route(first(tif+tvl),air.airports,air.nzCodes);assert.equal(r.departure.date,'16/11/2026');assert.equal(r.departure.time,'2300');});
testCase('NZ winter conversion',()=>{const f=P.readTVL(P.tokenize(tvl.replaceAll('161126','160626').replaceAll('171126','170626'))[0],2026);assert.equal(P.toNZ(f,air.airports).time,'2200');});
testCase('Conversion crosses calendar day',()=>{const f=P.readTVL(P.tokenize(tvl.replace(':1800:',':2330:'))[0],2026);const r=P.toNZ(f,air.airports);assert.equal(r.date,'17/11/2026');assert.equal(r.time,'0430');});
testCase('Indian half-hour offset',()=>{const f=P.readTVL(P.tokenize(tvl.replace('+SIN+','+DEL+'))[0],2026);assert.equal(P.toNZ(f,air.airports).time,'0130');});
testCase('Unknown timezone does not return local time as NZ',()=>{const f=P.readTVL(P.tokenize(tvl.replace('+SIN+','+ZZZ+'))[0],2026);assert.ok(P.toNZ(f,air.airports).error);});
testCase('US DST nonexistent time rejected',()=>assert.match(P.localInstant(P.dateParts('080326'),'0230','America/New_York').error,/Nonexistent/));
testCase('US DST repeated time rejected',()=>assert.match(P.localInstant(P.dateParts('011126'),'0130','America/New_York').error,/Ambiguous/));
testCase('NZ DST gap rejected',()=>assert.match(P.localInstant(P.dateParts('270926'),'0230','Pacific/Auckland').error,/Nonexistent/));
testCase('Missing time never becomes midnight',()=>{const f=P.readTVL(P.tokenize(tvl.replace(':1800:', '::'))[0],2026);assert.ok(P.toNZ(f,air.airports).error);});
testCase('Cancelled flight is not inbound selection',()=>{const b=first(tif+tvl+"RPI+1+HX'TVL+181126:1000:181126:1500+SYD+CHC+NZ+222:Y'");assert.equal(P.route(b,air.airports,air.nzCodes).arrival.arr,'CHC');});
testCase('Cancelled duplicate does not hide a confirmed flight',()=>{const b=first(tif+tvl+"RPI+1+HX'"+tvl+"RPI+1+HK'");assert.equal(P.route(b,air.airports,air.nzCodes).arrival.arr,'AKL');});
testCase('Return chosen after inbound, not earlier outbound',()=>{const b=first(tif+"TVL+011126:1000:011126:1100+AKL+SYD+NZ+111:Y'"+tvl+"TVL+201126:1000:201126:1100+AKL+SYD+NZ+112:Y'");assert.equal(P.route(b,air.airports,air.nzCodes).exit.depDate.display,'20/11/2026');});
testCase('Baggage pounds are not kilograms',()=>assert.equal(P.readTBD(P.tokenize("TBD++2:50:701'")[0]).unit,'lb'));
testCase('Baggage count without weight preserved',()=>assert.equal(P.readTBD(P.tokenize("TBD++2'")[0]).weight,null));
testCase('Ambiguous group baggage is not assigned to each passenger',()=>{const b=first(tif+"TIF+OTHER+BOB:A:2'"+tvl+"TBD++2:20:700'");assert.equal(P.baggage(b,b.passengers[0],b.flights[0]),'');});
testCase('Quoted commas in CSV',()=>assert.equal(P.csv('code,name\nUS,"United States, test"\n')[1][1],'United States, test'));
testCase('Contacts duplicate keys preserve all recipients',()=>{const c=P.contacts('Interdiction_Port, Airline_Code, Airline_Name, To, CC\nSIN,NZ,Air Test,a@example.invalid,\nSIN,NZ,Air Test,b@example.invalid,c@example.invalid');assert.equal(c['SIN|NZ'].to.length,2);});
testCase('Text template substitution is literal and non-executable',()=>assert.equal(P.fillTemplate('{{given}} / {{al}}',{given:'<img src=x>',al:'Test'}),'<img src=x> / Test'));
testCase('Unknown template placeholder fails clearly',()=>assert.throws(()=>P.fillTemplate('{{unknown}}',{})));
testCase('Port ALO CC applies to each configured airline and preserves airline CC',()=>{
  const data=['Interdiction_Port,Airline_Code,Airline_Name,To,CC',
    'ALO, DXB, shared@example.invalid; second@example.invalid, third@example.invalid',
    'DXB,EK,Air Test,first@example.invalid, airline@example.invalid; SHARED@example.invalid',
    'DXB,NZ,Air Test,next@example.invalid',
    'SIN,NZ,Air Test,singapore@example.invalid',
    'ALO, DXB, third@example.invalid; fourth@example.invalid',
    'ALO, SIN,', 'ALO, HKG, hongkong@example.invalid'].join('\n');
  const records=P.contacts(data);
  assert.equal(records['DXB|EK'].to.join('; '),'first@example.invalid');
  assert.equal(records['DXB|EK'].cc.join('; '),'airline@example.invalid; SHARED@example.invalid; second@example.invalid; third@example.invalid; fourth@example.invalid');
  assert.equal(records['DXB|NZ'].cc.join('; '),'shared@example.invalid; second@example.invalid; third@example.invalid; fourth@example.invalid');
  assert.equal(records['SIN|NZ'].cc.length,0);
  assert.equal(records['HKG|NZ'],undefined);
  const withoutAlo=data.split('\n').filter(row=>!row.startsWith('ALO, DXB,')).join('\n');
  assert.equal(P.contacts(withoutAlo)['DXB|NZ'].cc.length,0);
});
testCase('Current GitHub copied reference formats validate',()=>{assert.ok(Object.keys(P.contacts(fs.readFileSync(__dirname+'/../inter-cont.txt','utf8'))).length>20);const n=JSON.parse(fs.readFileSync(__dirname+'/../nationalities.json','utf8'));assert.equal(n.codes.NZL,'New Zealand');assert.equal(n.codes.USA,'United States of America');});

testCase('Each UNH message owns its header itinerary and passenger references',()=>{
  const firstMessage="UNH+1+PNRGOV:21:1:IA'"+tvl+"SRC'"+tif+"UNT+5+1'";
  const otherFlight="TVL+181126:1800:191126:0900+NRT+AKL+NZ+99:Y'";
  const secondMessage="UNH+2+PNRGOV:21:1:IA'"+otherFlight+"SRC'TIF+OTHER+BOB:A:1'UNT+5+2'";
  const result=parse(firstMessage+secondMessage);
  assert.equal(result.bookings.length,2);
  assert.equal(result.bookings[0].flights[0].dep,'SIN');
  assert.equal(result.bookings[1].flights[0].dep,'NRT');
  assert.notEqual(result.bookings[0].passengers[0].id,result.bookings[1].passengers[0].id);
});
testCase('Explicit non-PNRGOV messages do not contribute passengers',()=>{
  const result=parse("UNH+1+PAXLST:05:B:UN'"+tif+"UNT+3+1'");
  assert.equal(result.bookings.length,0);
  assert.match(result.warnings[0],/PAXLST/);
});
testCase('Explicit DOCS ref cannot overwrite a differently named passenger',()=>{
  const book=first(tif+"TIF+OTHER+BOB:A:2'"+docs.replace('TESTER/ALICE','OTHER/BOB'));
  assert.equal(book.passengers[0].given,'ALICE');
  assert.equal(book.passengers[0].details.docNo,undefined);
  assert.equal(book.passengers[1].details.docNo,undefined);
  assert.match(book.warnings[0],/conflicts/);
});
testCase('Unmatched explicit DOCS ref does not create or hydrate a passenger',()=>{
  const book=first(tif+docs.replace('+::1', '+::9'));
  assert.equal(book.passengers.length,1);
  assert.equal(book.passengers[0].details.docNo,undefined);
  assert.match(book.warnings[0],/unmatched/);
});
testCase('Selected booking locator cannot borrow another locator creation date',()=>{
  const book=first("RCI+NZ:DEMO01+1A:DEMO02::161126'"+tif);
  assert.equal(book.locators[0].locator,'DEMO01');
  assert.equal(book.bookingDate,'');
});
testCase('Baggage from a different flight is excluded even for one traveller',()=>{
  const book=first(tif+tvl+"TIF+TESTER+ALICE:A:1'TBD++1:12:700'TVL+171126:1500:171126:1610+AKL+WLG+NZ+4:Y'");
  assert.match(P.baggage(book,book.passengers[0],book.flights[0]),/12 kg/);
  assert.equal(P.baggage(book,book.passengers[0],book.flights[1]),'');
});

testCase('Additional C324 names are joined in order with primary title removed',()=>{
  const p=P.readTIF(P.tokenize("TIF+TESTER:I+ALICEMS:A:1::JANE:MARIE'")[0])[0];
  assert.equal(p.given,'ALICE JANE MARIE');
});
testCase('Single given name and infant type keep their existing interpretation',()=>{
  const p=P.readTIF(P.tokenize("TIF+TESTER:I+ALICE:IN:1'")[0])[0];
  assert.equal(p.given,'ALICE');
  assert.equal(p.type,'IN');
});
testCase('Additional names allow strict documents to match distinct references',()=>{
  const names="TIF+TESTER:I+ALICE:A:1::JANE:MARIE+BOB:A:2::LEE'";
  const alice=docs.replace('TESTER/ALICE','TESTER/ALICE JANE MARIE');
  const bob=docs.replace('TEST0001','TEST0002').replace('TESTER/ALICE','TESTER/BOB LEE').replace('+::1','+::2');
  const book=first(names+alice+bob+tvl+"TIF+TESTER:I+ALICE:A:1'");
  assert.equal(book.passengers.length,2);
  assert.equal(book.passengers[0].given,'ALICE JANE MARIE');
  assert.equal(book.passengers[0].details.docNo,'TEST0001');
  assert.equal(book.passengers[1].details.docNo,'TEST0002');
});
testCase('Additional names do not permit contradictory document surnames or given names',()=>{
  const names="TIF+TESTER:I+ALICE:A:1::JANE'";
  for(const identity of ['OTHER/ALICE JANE','TESTER/ALICE JACK']){
    const book=first(names+docs.replace('TESTER/ALICE',identity));
    assert.equal(book.passengers[0].details.docNo,undefined);
    assert.match(book.warnings[0],/conflicts/);
  }
});

const case2Tif = "TIF+TESTER:I+ALICEMS::1'";
const case2Flight = "TVL+281126:2125:291126:1325+HKG+AKL+NZ+999'";
const attachedDocs = docs.replace("/ALICE+::1", "/ALICEMS");
const unreferencedDocs = docs.replace("+::1", "");

function assertCorroborated(message, count) {
  const book = first(message);
  assert.equal(book.passengers.length, 1);
  const [p] = book.passengers;
  assert.equal(p.docs.length, count);
  assert.equal(p.given, 'ALICE');
  assert.equal(p.details.docNo, 'TEST0001');
  assert.equal(p.details.dob, '12/01/1990');
  assert.equal(p.details.sex, 'F');
  assert.equal(p.details.nationality, 'NZL');
  assert.deepEqual(Array.from(p.details.refs), ['1']);
  assert.doesNotMatch(p.warnings.join(' '), /Multiple passport/);
}

testCase('Case #2 corroborates an attached title with explicitly referenced DOCS', () => {
  assertCorroborated(case2Tif + attachedDocs + case2Flight + docs, 2);
});

testCase('Case #2 corroborates when the explicitly referenced record comes first', () => {
  assertCorroborated(case2Tif + docs + attachedDocs + case2Flight, 2);
});

testCase('Case #2 retains explicit provenance across duplicate reference tokens and unreferenced copies', () => {
  const repeatedRef = docs.replace("+::1", "+::1+::1");
  assertCorroborated(case2Tif + attachedDocs + repeatedRef + unreferencedDocs + case2Flight + repeatedRef + unreferencedDocs, 5);
});

for (const [label, before, after] of [
  ['passport number', 'TEST0001', 'TEST0002'],
  ['issuer', '/P/NZL/', '/P/AUS/'],
  ['expiry', '/12JAN30/', '/12JAN31/'],
  ['missing issuer', '/P/NZL/', '/P//'],
  ['non-title suffix', '/ALICEMS', '/ALICEBETH'],
]) {
  testCase('Case #2 leaves a conflict for ' + label, () => {
    const [p] = first(case2Tif + attachedDocs.replace(before, after) + case2Flight + docs).passengers;
    assert.equal(p.details.docNo, undefined);
    assert.match(p.warnings.join(' '), /Multiple passport/);
  });
}

testCase('Identical passport names and numbers still conflict when issuer or expiry differs', () => {
  for (const conflict of [docs.replace('/P/NZL/', '/P/AUS/'), docs.replace('/12JAN30/', '/12JAN31/')]) {
    for (const records of [docs + conflict, conflict + docs]) {
      const [p] = first(case2Tif + records + case2Flight).passengers;
      assert.equal(p.details.docNo, undefined);
      assert.match(p.warnings.join(' '), /Multiple passport/);
    }
  }
});

testCase('An unreferenced exact name cannot corroborate the title variant', () => {
  const [p] = first(case2Tif + attachedDocs + case2Flight + unreferencedDocs).passengers;
  assert.equal(p.details.docNo, undefined);
  assert.match(p.warnings.join(' '), /Multiple passport/);
});

testCase('Case #1 still rejects an explicitly referenced attached-name mismatch', () => {
  const book = first(case2Tif + attachedDocs.replace("'","+::1'") + case2Flight + docs);
  assert.equal(book.passengers[0].docs.length, 1);
  assert.equal(book.passengers[0].given, 'ALICE');
  assert.match(book.warnings.join(' '), /conflicts/);
});

testCase('Genuine DOCS names ending in title-like letters survive without corroboration', () => {
  for (const given of ['ADAMS', 'MISSY', 'ALEXMISS']) {
    const record = attachedDocs.replace('/ALICEMS', '/' + given);
    const book = first("TIF+TESTER:I+" + given + "::1'" + record);
    assert.equal(book.passengers.length, 1);
    assert.equal(book.passengers[0].given, given);
    assert.equal(book.passengers[0].details.docNo, 'TEST0001');
  }
});


const case5 = require('./case-5.cjs');
testCase('Case #5 keeps a title-only booking mononym with its passport fields',()=>{
  const parsed=P.parse(case5.sample);
  const [book]=parsed.bookings;
  assert.equal(book.passengers.length,1);
  const [pax]=book.passengers;
  assert.equal(pax.ref,'1');
  assert.equal(pax.docs[0].surname,'LNU');
  assert.equal(pax.docs[0].given,'NORTHWIND');
  const {fields}=P.derive(book,pax,{nat:require('../nationalities.json'),air,ports:{},parseWarnings:parsed.warnings});
  assert.deepEqual({...Object.fromEntries(Object.keys(case5.fields).map(key=>[key,fields[key]]))},case5.fields);
});
testCase('Case #5 keeps unrelated or ambiguous LNU documents separate',()=>{
  for(const sample of [
    case5.sample.replace('/LNU/NORTHWIND','/LNU/OTHERNAME'),
    case5.sample.replace('MS::1','ALICE MS::1'),
    case5.sample.replace("REF+:FAKE005'", "TIF+NORTHWIND:I+MR::2'"),
    case5.sample.replace("REF+:FAKE005'", "REF+:FAKE005'SSR+DOCS:HK:1:FJ:::::/P/IND/OTHERPASS/IND/08NOV00/F/10DEC35/LNU/NORTHWIND'"),
  ]){
    const [book]=P.parse(sample).bookings;
    const pax=book.passengers.find(passenger=>passenger.ref==='1');
    assert.equal(pax.docs.length,0);
  }
});
