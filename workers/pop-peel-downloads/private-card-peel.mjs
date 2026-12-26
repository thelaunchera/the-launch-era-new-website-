// Peel card state. Plain text and fixed choices only: anything outside this list is refused before it is stored and again before it is delivered.
export const PEEL_OCCASIONS=["cumple","boda","navidad","baby","genero","nuevo","quince","grado"];
export const isPeelDesign=id=>typeof id==="string"&&id.startsWith("peel-")&&PEEL_OCCASIONS.includes(id.slice(5));
const plates=["","dorado","farol","fiesta","lirios","mariposa","medianoche","mono","navidad","osita","osito","ovalo","quince","birrete"];
const papers=["","marfil","rosa","lila","cielo","salvia","frambuesa","mantequilla","lino","vino","noche","marino"];
const songs=[...PEEL_OCCASIONS,"off"];
const obj=v=>v&&typeof v==="object"&&!Array.isArray(v);
const num=(v,min,max)=>typeof v==="number"&&Number.isFinite(v)&&v>=min&&v<=max;
const str=(v,n)=>typeof v==="string"&&v.length<=n&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v);
const keys=(v,list)=>Object.keys(v).every(k=>list.includes(k));
const size=v=>Array.isArray(v)&&v.length===2&&v.every(n=>Number.isSafeInteger(n)&&n>=1&&n<=1080);
const fail=()=>{throw Error("invalid_settings");};
export function cleanPeel(v){
 if(!obj(v)||!keys(v,["v","occ","kick","title","plate","paper","font","song","baby","date","time","place","phone","crop","photo","slots","spots"]))fail();
 if(v.v!==1||!PEEL_OCCASIONS.includes(v.occ)||!str(v.kick,30)||!str(v.title,34)||!plates.includes(v.plate)||!papers.includes(v.paper)||!["script","clas","fun"].includes(v.font)||!songs.includes(v.song)||!["nina","nino"].includes(v.baby))fail();
 if(!/^(?:\d{4}-\d{2}-\d{2})?$/.test(v.date)||typeof v.date!=="string"||typeof v.time!=="string"||!/^(?:\d{2}:\d{2})?$/.test(v.time)||!str(v.place,120)||typeof v.phone!=="string"||!/^[0-9+() .-]{0,20}$/.test(v.phone))fail();
 if(!obj(v.crop)||!keys(v.crop,["z","x","y"])||!num(v.crop.z,1,3)||!num(v.crop.x,0,100)||!num(v.crop.y,0,100))fail();
 if(v.photo!==undefined&&!size(v.photo))fail();
 if(!Array.isArray(v.slots)||v.slots.length!==6||v.slots.some(s=>!obj(s)||!keys(s,["st","note","size","cut"])||typeof s.st!=="string"||!/^[a-z0-9]{1,24}$/.test(s.st)||!str(s.note,90)||(s.size!==undefined&&!size(s.size))||(s.cut!==undefined&&(s.cut!==true||s.size===undefined))))fail();
 if(!Array.isArray(v.spots)||v.spots.length!==6||v.spots.some(p=>!Array.isArray(p)||p.length!==2||!p.every(n=>num(n,-20,120))))fail();
 return {v:1,occ:v.occ,kick:v.kick,title:v.title,plate:v.plate,paper:v.paper,font:v.font,song:v.song,baby:v.baby,date:v.date,time:v.time,place:v.place,phone:v.phone,
  crop:{z:v.crop.z,x:v.crop.x,y:v.crop.y},...(v.photo?{photo:[...v.photo]}:{}),
  slots:v.slots.map(s=>({st:s.st,note:s.note,...(s.size?{size:[...s.size]}:{}),...(s.cut?{cut:true}:{})})),spots:v.spots.map(p=>[...p])};
}
export const peelNeedsSheet=p=>!!p.photo||p.slots.some(s=>s.size);
