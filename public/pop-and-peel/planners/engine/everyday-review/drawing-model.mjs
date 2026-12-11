// Review-only drawing data, separate from the commercial persistence schema.
export const INKS=Object.freeze(['#382b2c','#91475a','#486a9b','#53734d','#a36b29','#e8acbb','#f0e1cf','#ffffff']);
export const WIDTHS=Object.freeze([2,4,8,16,28]);
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function point(x,y){if(!Number.isFinite(x)||!Number.isFinite(y))throw TypeError('Invalid point');return [Math.round(clamp(x,0,1000)*10)/10,Math.round(clamp(y,0,500)*10)/10]}
export function stroke(tool,color,width,points){
 if(!['pen','marker'].includes(tool)||!INKS.includes(color)||!WIDTHS.includes(width)||!Array.isArray(points)||!points.length||points.length>400)throw TypeError('Invalid stroke');
 return {tool,color,width,points:points.map(p=>{if(!Array.isArray(p)||p.length!==2)throw TypeError('Invalid point');return point(...p)})};
}
const distance=(p,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy,t=l?clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l,0,1):0;return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy)};
export function eraseAt(items,p,radius=18){return items.filter(s=>!s.points.some((a,i)=>distance(p,a,s.points[Math.max(0,i-1)])<=radius+s.width/2))}
export function addStroke(items,s){if(items.length>=60||items.reduce((n,v)=>n+v.points.length,0)+s.points.length>6000)throw Error('Page drawing limit');return [...items,stroke(s.tool,s.color,s.width,s.points)]}
export function pathData(s){const [first,...rest]=s.points;return 'M '+first.join(' ')+' '+(rest.length?rest.map(p=>'L '+p.join(' ')).join(' '):'L '+(first[0]+.01)+' '+first[1])}
export function createHistory(initial=[]){let value=initial,undo=[],redo=[];return {get value(){return value},get canUndo(){return undo.length>0},get canRedo(){return redo.length>0},commit(next){if(next===value)return false;undo.push(value);if(undo.length>12)undo.shift();redo=[];value=next;return true},undo(){if(undo.length){redo.push(value);value=undo.pop()}return value},redo(){if(redo.length){undo.push(value);value=redo.pop()}return value}}}
