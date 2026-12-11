// Original vector and typographic review artwork. These are not paid asset entitlements.
const sets={
 everyday:{
 palette:['#f1d7cd','#e9b9c4','#f4e4c7','#d9dfcb','#e4d5e9'],ink:'#62414a',
 functional:[['morning','Morning ritual','Ritual de mañana'],['evening','Evening ritual','Ritual de noche'],['priority','Top priority','Prioridad'],['errands','Errands','Recados'],['appointments','Appointment','Cita'],['tidy','Reset the room','Ordenar'],['habit','Habit check','Revisar hábito'],['week','Weekly reset','Reinicio semanal'],['gratitude','Grateful today','Hoy agradezco'],['reflect','Reflect','Reflexionar']],
 labels:[['slow','Slow morning','Mañana tranquila'],['little','Little moments','Pequeños momentos'],['one','One thing at a time','Una cosa a la vez'],['fresh','Fresh start','Nuevo comienzo'],['home','Home day','Día en casa'],['joy','Choose joy','Elige alegría'],['kind','Be kind to yourself','Trátate con cariño'],['simple','Keep it simple','Hazlo sencillo']],
 decorative:[['bow','Soft bow','Lazo suave','bow'],['bloom','Little bloom','Flor pequeña','flower'],['sparkle','Little sparkle','Destello','spark'],['heart','Warm heart','Corazón cálido','heart']],
 icons:[['cup','Morning cup','Taza de mañana','cup'],['clock','Time block','Bloque de tiempo','clock'],['house','Home','Casa','house'],['check','Checklist','Lista','check']],
 washi:[['linen','Peach linen','Lino durazno','linen'],['stripe','Rose stripe','Raya rosa','stripe'],['grid','Cream gingham','Cuadros crema','grid'],['dot','Lilac dots','Lunares lila','dot']]
 },
 wellness:{
 palette:['#d6e3ce','#b9cfbf','#e9e5cd','#e4c5c9','#cddbd8'],ink:'#365b45',
 functional:[['sleep','Sleep journal','Diario de sueño'],['water','Water break','Pausa para agua'],['mood','Mood check','Registro de ánimo'],['meal','Meal notes','Notas de comida'],['stretch','Stretch break','Pausa para estirar'],['walk','Gentle walk','Paseo tranquilo'],['care','Self-care ritual','Ritual de autocuidado'],['breath','Quiet moment','Momento de calma'],['journal','Journal time','Hora de escribir'],['rest','Rest day','Día de descanso']],
 labels:[['soft','A softer day','Un día más suave'],['enough','I am enough','Soy suficiente'],['pace','At my own pace','A mi ritmo'],['space','Make space','Haz espacio'],['listen','Listen inward','Escucha tu interior'],['pause','Permission to pause','Permiso para pausar'],['grow','Small growth','Pequeños avances'],['care-note','Care comes first','Cuidarme primero']],
 decorative:[['leaf','Sage leaf','Hoja de salvia','leaf'],['moon','Quiet moon','Luna tranquila','moon'],['flower','Wildflower','Flor silvestre','flower'],['sun','Gentle sun','Sol suave','sun']],
 icons:[['drop','Water drop','Gota de agua','drop'],['pillow','Rest pillow','Almohada','pillow'],['heart','Care heart','Corazón de cuidado','heart'],['spark','Calm sparkle','Destello de calma','spark']],
 washi:[['linen','Sage linen','Lino salvia','linen'],['stripe','Olive stripe','Raya oliva','stripe'],['grid','Herbal gingham','Cuadros herbales','grid'],['dot','Mint dots','Lunares menta','dot']]
 },
 creative:{
 palette:['#e4d9f1','#b5c4df','#f3eee6','#d6adbc','#d7d1e8'],ink:'#51476b',
 functional:[['idea','New concept','Nuevo concepto'],['shoot','Shoot day','Día de grabación'],['edit','Editing session','Sesión de edición'],['post','Post planned','Publicación prevista'],['campaign','Campaign day','Día de campaña'],['brief','Creative brief','Brief creativo'],['deadline','Deadline','Fecha límite'],['review','Design review','Revisión de diseño'],['launch','Launch day','Día de lanzamiento'],['batch','Batch content','Contenido en lote']],
 labels:[['create','Make something','Crea algo'],['draft','First draft','Primer borrador'],['inspo','Inspiration found','Inspiración encontrada'],['experiment','Try a new idea','Prueba otra idea'],['color','Color story','Historia de color'],['voice','Find your voice','Encuentra tu voz'],['play','Room to play','Espacio para jugar'],['done','Ready to share','Listo para compartir']],
 decorative:[['star','Studio star','Estrella del estudio','spark'],['ribbon','Lavender bow','Lazo lavanda','bow'],['flower','Paper flower','Flor de papel','flower'],['heart','Creative love','Amor creativo','heart']],
 icons:[['camera','Camera','Cámara','camera'],['palette','Artist palette','Paleta artística','palette'],['pencil','Pencil','Lápiz','pencil'],['calendar','Content grid','Cuadrícula de contenido','calendar']],
 washi:[['linen','Lavender linen','Lino lavanda','linen'],['stripe','Powder blue stripe','Raya azul suave','stripe'],['grid','Studio gingham','Cuadros de estudio','grid'],['dot','Mauve dots','Lunares malva','dot']]
 },
 money:{
 palette:['#ead7b9','#d7b99a','#f2e5cd','#d5deca','#e3c9bf'],ink:'#735039',
 functional:[['payday','Payday','Día de cobro'],['bill','Bill due','Factura pendiente'],['budget','Budget check','Revisar presupuesto'],['income','Income recorded','Ingreso registrado'],['expense','Expense recorded','Gasto registrado'],['saving','Savings deposit','Depósito de ahorro'],['debt','Debt payment','Pago de deuda'],['renewal','Renewal date','Fecha de renovación'],['review','Money review','Revisión de dinero'],['goal','Goal update','Actualizar meta']],
 labels:[['intent','Spend with intention','Gasta con intención'],['progress','Little progress','Pequeños avances'],['plan','Plan ahead','Planifica antes'],['future','For future me','Para mi futuro'],['win','Small money win','Pequeño logro'],['choice','Mindful choice','Elección consciente'],['focus','My money goal','Mi meta de dinero'],['learn','Learning as I go','Aprendo en el camino']],
 decorative:[['bow','Caramel bow','Lazo caramelo','bow'],['star','Golden sparkle','Destello dorado','spark'],['leaf','Growth leaf','Hoja de crecimiento','leaf'],['heart','Warm heart','Corazón cálido','heart']],
 icons:[['coin','Coin','Moneda','coin'],['wallet','Wallet','Cartera','wallet'],['chart','Progress chart','Gráfico de progreso','chart'],['check','Payment check','Pago marcado','check']],
 washi:[['linen','Sand linen','Lino arena','linen'],['stripe','Caramel stripe','Raya caramelo','stripe'],['grid','Oat gingham','Cuadros avena','grid'],['dot','Gold dots','Lunares dorados','dot']]
 }
};
export const vectorPaths=Object.freeze({
 bow:'M12 12L3 5 3 17 12 12 21 5 21 17 12 12 8 22 12 19 16 22 12 12',
 flower:'M12 8C6-1 0 7 7 12C0 17 7 25 12 17C17 25 24 17 17 12C24 7 18-1 12 8Z M12 10V14',
 spark:'M12 1L15 9 23 12 15 15 12 23 9 15 1 12 9 9Z',
 heart:'M12 21L3 12C-2 4 7 0 12 7C17 0 26 4 21 12Z',
 cup:'M4 7H17V16Q17 20 11 20Q4 20 4 16Z M17 9H20Q24 9 21 14L17 15 M3 22H19',
 clock:'M12 2A10 10 0 1 0 12 22A10 10 0 1 0 12 2 M12 5V12L17 15',
 house:'M2 11L12 2 22 11M5 10V22H19V10M10 22V15H14V22',
 check:'M3 12L9 19 21 5',
 leaf:'M3 21Q1 5 21 3Q23 22 3 21M3 21L18 6',
 moon:'M16 2Q8 7 12 14Q15 19 22 17Q17 24 8 21Q0 17 3 8Q6 2 16 2Z',
 sun:'M12 6A6 6 0 1 0 12 18A6 6 0 1 0 12 6 M12 0V3M12 21V24M0 12H3M21 12H24M3 3L6 6M18 18L21 21M3 21L6 18M18 6L21 3',
 drop:'M12 1Q2 13 4 17Q6 23 12 23Q18 23 20 17Q22 13 12 1Z',
 pillow:'M3 4Q12 7 21 4Q18 12 21 20Q12 17 3 20Q6 12 3 4Z',
 camera:'M2 7H7L9 4H15L17 7H22V20H2Z M12 9A4 4 0 1 0 12 17A4 4 0 1 0 12 9',
 palette:'M12 2C2 2-1 13 4 19Q8 24 13 20Q16 18 14 15Q12 12 18 12Q24 12 21 7Q18 2 12 2Z M6 8H7M11 5H12M17 7H18M5 13H6',
 pencil:'M3 21L6 13 17 2 22 7 11 18Z M6 13L11 18M14 5L19 10',
 calendar:'M2 5H22V22H2ZM2 10H22M8 2V7M16 2V7M8 10V22M16 10V22M2 16H22',
 coin:'M12 2A10 10 0 1 0 12 22A10 10 0 1 0 12 2 M15 7H10Q7 7 7 10Q7 12 12 12Q17 12 17 15Q17 18 9 18M12 5V20',
 wallet:'M3 5H20V21H3Q1 21 1 18V8Q1 5 3 5Z M22 11H15V17H22ZM17 14H18M4 5L16 2V5',
 chart:'M3 3V21H22M6 17L11 11 15 14 22 5M16 5H22V11'
});
const categories=['functional','labels','decorative','icons','washi'];
export const editionCollections=Object.freeze(Object.fromEntries(Object.entries(sets).map(([edition,set])=>[edition,Object.freeze(categories.flatMap((category,ci)=>set[category].map(([slug,en,es,art],i)=>Object.freeze({id:'review-'+edition+'-'+category+'-'+slug,edition,category,en,es,bg:set.palette[(i+ci)%set.palette.length],ink:set.ink,art:art||(category==='functional'?'tag':'label')}))))])));
export function collectionFor(edition){return Object.hasOwn(editionCollections,edition)?editionCollections[edition]:[]}
