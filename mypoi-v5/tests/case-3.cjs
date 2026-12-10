const traveller = "TIF+NORTHWIND:I+ALICE ELEANOR WESTERLY MS:A:1'";
const passport = '/P/MYS/CASE3TEST/MYS/12JAN90/F/12JAN31/';
const named = passport + 'NORTHWIND/ALICE ELEANOR WESTERLY';
const aliasSurname = 'NORTHWIND ALICE ELEANOR WESTER';
const alias = passport + aliasSurname + '/FNU';
const split = text => text.length > 70 ? text.slice(0, 70) + ':' + text.slice(70) : text;
const docs = (text, ref = '') => 'SSR+DOCS:HK:1:NZ' + (ref ? ':::SIN:AKL:' : ':::::') + text + (ref ? '+::' + ref : '') + "'";
const inbound = "TVL+161126:1800:171126:0900+SIN+AKL+NZ+281:Y'";
const sample = "UNA:+.?*'UNH+1+PNRGOV:11:1:IA'SRC'RCI+NZ:CASE03::011126:1200'" +
  traveller + docs(split(named)) + docs(split(named)) + docs(split(alias)) + inbound +
  docs(split(alias), '1') + traveller + "TBD++1:22:700++MP'TVL+201126:0800:201126:1000+AKL+SYD+NZ+102:Y'UNT+13+1'";

function supportsCase3(bundle) {
  const [major, minor, patch] = bundle.slice('pnr-engine-'.length, -'.js'.length).split('.').map(Number);
  return major > 1 || (major === 1 && (minor > 0 || patch >= 6));
}

module.exports = {traveller, passport, named, alias, aliasSurname, docs, inbound, sample, supportsCase3};
