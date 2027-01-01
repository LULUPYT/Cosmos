const input=document.getElementById('creator-object-search');
const clear=document.getElementById('creator-object-search-clear');
const list=document.getElementById('creator-object-list');
const status=document.getElementById('creator-object-filter-status');
const sort=document.getElementById('creator-object-sort');

if(input&&clear&&list&&status){
 const normalize=value=>String(value||'').normalize('NFKC').toLocaleLowerCase('ru').trim();
 const collator=new Intl.Collator('ru',{sensitivity:'base',numeric:true});
 const originalOrder=new WeakMap();
 let orderIndex=0;
 input.setAttribute('aria-controls','creator-object-list');

 const getRows=()=>[...list.children].filter(node=>
  node.matches('button,[role="button"],.planet-row,.planet-item,.creator-object-item')
 );

 const sortRows=rows=>{
  rows.forEach(row=>{
   if(!originalOrder.has(row))originalOrder.set(row,orderIndex++);
  });
  const mode=sort?.value||'default';
  if(mode==='default')return rows.sort((a,b)=>originalOrder.get(a)-originalOrder.get(b));
  return rows.sort((a,b)=>{
   const aName=normalize(a.dataset.name||a.getAttribute('aria-label')||a.title||a.textContent);
   const bName=normalize(b.dataset.name||b.getAttribute('aria-label')||b.title||b.textContent);
   const result=collator.compare(aName,bName);
   return mode==='desc'?-result:result;
  });
 };

 const refresh=()=>{
  const query=normalize(input.value);
  const rows=getRows();
  const ordered=sortRows(rows);
  const needsReorder=ordered.some((row,index)=>row!==rows[index]);
  if(needsReorder)ordered.forEach(row=>list.appendChild(row));

  let shown=0;
  ordered.forEach(row=>{
   const searchable=[
    row.textContent,
    row.dataset.name,
    row.dataset.type,
    row.getAttribute('aria-label'),
    row.title
   ].filter(Boolean).join(' ');
   const match=!query||normalize(searchable).includes(query);
   row.hidden=!match;
   if(match)shown++;
  });

  const empty=list.querySelector('.creator-object-empty');
  if(empty)empty.hidden=Boolean(query)||ordered.length>0;
  clear.hidden=!input.value;
  status.textContent=query
   ?(shown?'Найдено: '+shown:'Совпадений нет — проверь название.')
   :(ordered.length?'Объектов: '+ordered.length:'');
 };

 input.addEventListener('input',refresh);
 input.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&input.value){
   event.preventDefault();
   input.value='';
   refresh();
  }
 });
 clear.addEventListener('click',()=>{
  input.value='';
  refresh();
  input.focus();
 });
 sort?.addEventListener('change',refresh);
 new MutationObserver(records=>{
  const rebuilt=records.some(record=>record.type==='childList'&&record.removedNodes.length&&record.addedNodes.length);
  if(rebuilt&&input.value){
   input.value='';
   sort&&(sort.value='default');
  }
  refresh();
 }).observe(list,{childList:true,subtree:true,characterData:true});
 refresh();
}