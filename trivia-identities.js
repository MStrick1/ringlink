// Source profiles sometimes combine a later namesake, relative or opponent
// with the actual performer. These exclusions apply only to trivia.
const {normalize}=require('./mystery-wrestler');
const otherPeople={'The Great Muta':'thegreatnita','Davey Boy Smith':'daveyboysmithjr','The Undertaker':'theuppertaker'};
const earliest={'MVP':'2001','Awesome Kong':'2002'};
const latest={'Davey Boy Smith':'2002-05-18','Dynamite Kid':'1996-12-31'};
function validAlias(name,alias){return normalize(alias)!==otherPeople[name];}
function validAppearance(name,m){
 return !(m.date<earliest[name]||m.date>latest[name]);
}
module.exports={validAlias,validAppearance};
